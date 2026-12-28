var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Cadenza: a cellist's week of posts, laid over when people are listening.
 *
 * Frame: one phone column. The week | the board: seven days across, morning to
 * night down, shaded by how many followers are online, with every post sitting
 * at its time | the posts for the chosen day | one button to add.
 *
 * A post can be dragged to any day and time on the board, or moved from its
 * sheet. The shading, the best open slot, the warning about posts too close
 * together and the day list all follow from where the posts are.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page.
 *
 * Container policy: the board is full width. The day list is rows, no cards.
 *
 * Fixture policy: the week of Monday, July 6. Times are minutes after midnight.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Slider} from '@astryxdesign/core/Slider';
import {ChevronRightIcon, PlusIcon, SparklesIcon, Trash2Icon} from 'lucide-react';

// ============= THE WEEK =============

type Platform = 'lens' | 'pulse' | 'echo' | 'boards';
type Art = 'cello' | 'keys' | 'score' | 'metronome' | 'stage' | 'rosin';

interface Post {
  id: string;
  day: number;
  time: number;
  platform: Platform;
  art: Art;
  title: string;
}

const PLATFORMS: Record<Platform, {name: string; color: string}> = {
  lens: {name: 'Lens', color: '#BC1F6E'},
  pulse: {name: 'Pulse', color: '#2456CC'},
  echo: {name: 'Echo', color: '#0B7461'},
  boards: {name: 'Boards', color: '#A84B08'},
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const FIRST_DATE = 6;
const START = 6 * 60;
const END = 23 * 60;
const HOURS = (END - START) / 60;
const HOUR_PX = 19;
const BOARD_PX = HOURS * HOUR_PX;
/** Closer than this and followers see two in a row. */
const TOO_CLOSE = 60;

const POSTS: Post[] = [
  {id: 'a', day: 0, time: 480, platform: 'lens', art: 'cello', title: 'Monday warm-up, no talking'},
  {id: 'b', day: 0, time: 750, platform: 'pulse', art: 'metronome', title: 'What 60 beats a minute feels like'},
  {id: 'c', day: 0, time: 1140, platform: 'echo', art: 'stage', title: 'Rehearsal room, one take'},
  {id: 'd', day: 1, time: 510, platform: 'boards', art: 'score', title: 'How I mark bowings'},
  {id: 'e', day: 1, time: 1110, platform: 'lens', art: 'keys', title: 'Finding the tenor clef on a piano'},
  {id: 'f', day: 3, time: 540, platform: 'lens', art: 'rosin', title: 'Rosin: how much is too much'},
  {id: 'g', day: 3, time: 560, platform: 'pulse', art: 'cello', title: 'Third position in 40 seconds'},
  {id: 'h', day: 3, time: 780, platform: 'echo', art: 'metronome', title: 'Slow practice, full hour'},
  {id: 'i', day: 3, time: 1110, platform: 'pulse', art: 'stage', title: 'Backstage at the Alder'},
  {id: 'j', day: 4, time: 465, platform: 'echo', art: 'cello', title: 'Morning scales, C minor'},
  {id: 'k', day: 4, time: 720, platform: 'lens', art: 'score', title: 'A page turn gone wrong'},
  {id: 'l', day: 4, time: 1200, platform: 'pulse', art: 'stage', title: 'Doors open in ten minutes'},
  {id: 'm', day: 5, time: 660, platform: 'boards', art: 'rosin', title: 'What is in my case'},
  {id: 'n', day: 6, time: 600, platform: 'lens', art: 'keys', title: 'Sunday duet with my dad'},
  {id: 'o', day: 6, time: 1125, platform: 'echo', art: 'cello', title: 'The Swan, start to finish'},
];

const IDEAS: {art: Art; platform: Platform; title: string}[] = [
  {art: 'cello', platform: 'lens', title: 'Why my A string keeps snapping'},
  {art: 'score', platform: 'boards', title: 'Fingerings for the Elgar opening'},
  {art: 'stage', platform: 'pulse', title: 'Tuning in a cold hall'},
  {art: 'keys', platform: 'echo', title: 'Playing along with my first student'},
];

/** Share of followers online, 0 to 1. A quick morning, a lunch bump, a long evening. */
const PULL = [0.7, 0.62, 1, 0.8, 0.66, 0.42, 0.56];
function online(day: number, time: number) {
  const h = time / 60;
  const hill = (at: number, wide: number) => Math.exp(-(((h - at) / wide) ** 2));
  return Math.min(1, PULL[day] * (hill(19.2, 2.3) + 0.5 * hill(8.2, 1.4) + 0.38 * hill(12.5, 1.5)));
}

function clock(min: number) {
  const h = Math.floor(min / 60);
  return \`\${((h + 11) % 12) + 1}:\${String(min % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}

function neighbor(posts: Post[], post: Post): Post | undefined {
  return posts.find(p => p.id !== post.id && p.day === post.day && Math.abs(p.time - post.time) < TOO_CLOSE);
}

/** The busiest hour of the week with nothing within three hours of it. */
function bestSlot(posts: Post[]): {day: number; time: number} | null {
  let best: {day: number; time: number; value: number} | null = null;
  for (let day = 0; day < 7; day += 1) {
    for (let time = 7 * 60; time <= 22 * 60; time += 30) {
      if (posts.some(p => p.day === day && Math.abs(p.time - time) < 180)) continue;
      const value = online(day, time);
      if (value > 0.3 && (best === null || value > best.value)) best = {day, time, value};
    }
  }
  return best;
}

const TOKENS = {
  '--plum': 'light-dark(#9A1658, #FF9CC8)',
  '--fill': 'light-dark(#9A1658, #F28AB9)',
  '--on-fill': 'light-dark(#FFFFFF, #2B0718)',
  '--heat': 'light-dark(#F05A9D, #E8488F)',
  '--ground': 'light-dark(#FFF7FA, #1A1417)',
  '--tint': 'light-dark(#FFE6F0, #45202F)',
  '--close': 'light-dark(#9A4A00, #FFB765)',
} as CSSProperties;

type Sheet = {kind: 'post'; id: string} | {kind: 'add'; day: number; time: number};

// ============= SCREEN =============

export default function MobilePostWeekStripTemplate() {
  const [posts, setPosts] = useState(POSTS);
  const [day, setDay] = useState(3);
  const [drag, setDrag] = useState<{id: string; day: number; time: number} | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const board = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const live = drag ? posts.map(p => (p.id === drag.id ? {...p, day: drag.day, time: drag.time} : p)) : posts;
  const slot = bestSlot(live);
  const dayPosts = live.filter(p => p.day === day).sort((a, b) => a.time - b.time);
  const editing = sheet?.kind === 'post' ? posts.find(p => p.id === sheet.id) : undefined;

  const change = (next: Post[], text: string) => {
    const before = posts;
    setPosts(next);
    setToast({text, undo: () => setPosts(before)});
  };
  const move = (id: string, patch: Partial<Post>) => setPosts(ps => ps.map(p => (p.id === id ? {...p, ...patch} : p)));

  const spaceOut = (post: Post) => {
    let time = post.time;
    while (posts.some(p => p.id !== post.id && p.day === post.day && Math.abs(p.time - time) < TOO_CLOSE) && time < END - 30) time += 5;
    change(posts.map(p => (p.id === post.id ? {...p, time} : p)), \`Moved to \${clock(time)}\`);
  };

  const follow = (e: PointerEvent, id: string) => {
    const r = board.current?.getBoundingClientRect();
    if (!r) return;
    const d = Math.min(6, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 7)));
    const raw = START + ((e.clientY - r.top) / HOUR_PX) * 60;
    setDrag({id, day: d, time: Math.min(END - 30, Math.max(START + 30, Math.round(raw / 15) * 15))});
    setDay(d);
  };
  const grab = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = false;
  };
  const drop = (post: Post) => {
    if (drag && moved.current) change(posts.map(p => (p.id === post.id ? {...p, day: drag.day, time: drag.time} : p)), \`Moved to \${DAYS[drag.day]}, \${clock(drag.time)}\`);
    setDrag(null);
  };

  const add = (idea: (typeof IDEAS)[number], at: {day: number; time: number}) => {
    setSheet(null);
    setDay(at.day);
    change([...posts, {...idea, id: \`new-\${posts.length}-\${at.day}-\${at.time}\`, day: at.day, time: at.time}], \`Added for \${DAYS[at.day]}, \${clock(at.time)}\`);
  };

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll, styles.pad)}>
          <header {...stylex.props(styles.head)}>
            <div>
              <h1 {...stylex.props(styles.title)}>July 6 to 12</h1>
              <p {...stylex.props(styles.sub)}>
                {drag ? \`\${DAYS[drag.day]}, \${clock(drag.time)}: \${Math.round(online(drag.day, drag.time) * 100)}% online\` : \`\${posts.length} posts lined up\`}
              </p>
            </div>
            <Mark />
          </header>

          <div {...stylex.props(styles.boardWrap)}>
            <div {...stylex.props(styles.axis)} aria-hidden="true">
              {[9, 12, 15, 18, 21].map(h => <span key={h} {...stylex.props(styles.axisLabel)} style={{top: (h * 60 - START) / 60 * HOUR_PX}}>{h === 12 ? 'Noon' : \`\${((h + 11) % 12) + 1} \${h < 12 ? 'AM' : 'PM'}\`}</span>)}
            </div>
            <div {...stylex.props(styles.boardMain)}>
              <div {...stylex.props(styles.dayHead)} role="tablist" aria-label="Day">
                {DAYS.map((d, i) => (
                  <button key={d} type="button" role="tab" aria-selected={day === i} aria-label={\`\${d}, \${live.filter(p => p.day === i).length} posts\`} {...stylex.props(styles.day, day === i && styles.dayOn)} onClick={() => setDay(i)}>
                    {d.slice(0, 1)}
                    <span {...stylex.props(styles.dayNumber, day === i && styles.dayNumberOn)}>{FIRST_DATE + i}</span>
                  </button>
                ))}
              </div>
              <div ref={board} {...stylex.props(styles.board)} style={{height: BOARD_PX}}>
                <Heat day={day} />
                {slot ? (
                  <button type="button" aria-label={\`Best open slot: \${DAYS[slot.day]}, \${clock(slot.time)}\`} {...stylex.props(styles.slot)} style={{left: \`\${((slot.day + 0.5) / 7) * 100}%\`, top: ((slot.time - START) / 60) * HOUR_PX}} onClick={() => setSheet({kind: 'add', ...slot})}>
                    <span {...stylex.props(styles.slotRing)}><Icon icon={PlusIcon} size="sm" /></span>
                  </button>
                ) : null}
                {live.map(p => {
                  const near = neighbor(live, p);
                  const held = drag?.id === p.id;
                  const nudge = near ? (near.time > p.time || (near.time === p.time && near.id > p.id) ? -7 : 7) : 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={\`\${p.title}, \${DAYS[p.day]} \${clock(p.time)}, \${PLATFORMS[p.platform].name}\`}
                      {...stylex.props(styles.pin, held && styles.pinHeld)}
                      style={{left: \`calc(\${((p.day + 0.5) / 7) * 100}% + \${nudge}px)\`, top: ((p.time - START) / 60) * HOUR_PX}}
                      onPointerDown={grab}
                      onPointerMove={e => {
                        if (e.buttons !== 1) return;
                        if (!moved.current && Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return;
                        moved.current = true;
                        follow(e, p.id);
                      }}
                      onPointerUp={() => drop(p)}
                      onPointerCancel={() => setDrag(null)}
                      onClick={() => {
                        setDay(p.day);
                        if (!moved.current) setSheet({kind: 'post', id: p.id});
                        moved.current = false;
                      }}
                    >
                      <span {...stylex.props(styles.dot, near && styles.dotClose)} style={{backgroundColor: PLATFORMS[p.platform].color}}><Glyph platform={p.platform} /></span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <section aria-label={DAYS[day]} {...stylex.props(styles.section)}>
            <h2 {...stylex.props(styles.h2)}>{DAYS[day]}</h2>
            {dayPosts.length === 0 ? (
              <div {...stylex.props(styles.none)}>
                <p {...stylex.props(styles.emptyText)}>Nothing planned{slot?.day === day ? \`, and \${clock(slot.time)} is your best open slot this week.\` : '.'}</p>
                <button type="button" {...stylex.props(styles.secondary)} onClick={() => setSheet({kind: 'add', day, time: slot?.day === day ? slot.time : 19 * 60})}>Pick an idea</button>
              </div>
            ) : (
              <ul {...stylex.props(styles.list)}>
                {dayPosts.map((p, i) => {
                  const close = i > 0 && p.time - dayPosts[i - 1].time < TOO_CLOSE;
                  return (
                    <li key={p.id}>
                      {close ? (
                        <div {...stylex.props(styles.warn)}>
                          <span>Only {p.time - dayPosts[i - 1].time} min apart</span>
                          <button type="button" {...stylex.props(styles.warnButton)} onClick={() => spaceOut(p)}>Space out</button>
                        </div>
                      ) : null}
                      <button type="button" {...stylex.props(styles.row)} onClick={() => setSheet({kind: 'post', id: p.id})}>
                        <Thumb art={p.art} size={60} />
                        <span {...stylex.props(styles.rowText)}>
                          <span {...stylex.props(styles.rowTitle)}>{p.title}</span>
                          <span {...stylex.props(styles.sub, styles.rowSub)}>
                            <span {...stylex.props(styles.tiny)} style={{backgroundColor: PLATFORMS[p.platform].color}}><Glyph platform={p.platform} /></span>
                            {PLATFORMS[p.platform].name}, {clock(p.time)}
                          </span>
                        </span>
                        <span {...stylex.props(styles.chevron)}><Icon icon={ChevronRightIcon} size="sm" /></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        <div {...stylex.props(styles.bar)}>
          <button type="button" {...stylex.props(styles.primary, styles.wide)} onClick={() => setSheet({kind: 'add', ...(slot ?? {day, time: 19 * 60})})}>
            <Icon icon={SparklesIcon} size="sm" />
            {slot ? \`Fill \${DAYS[slot.day]}, \${clock(slot.time)}\` : 'Add a post'}
          </button>
        </div>
      </main>

      <BottomSheet height="hug" label="Move post" isOpen={editing !== undefined} onOpenChange={o => { if (!o) setSheet(null); }}>
        {editing ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.sheetTop)}>
              <Thumb art={editing.art} size={76} />
              <div {...stylex.props(styles.rowText)}>
                <Heading level={2}>{editing.title}</Heading>
                <p {...stylex.props(styles.sub)}>{PLATFORMS[editing.platform].name}</p>
              </div>
            </div>
            <DayPicker value={editing.day} onPick={d => { move(editing.id, {day: d}); setDay(d); }} />
            <p {...stylex.props(styles.when)}>{clock(editing.time)}<span {...stylex.props(styles.sub)}>{Math.round(online(editing.day, editing.time) * 100)}% of followers online</span></p>
            <div {...stylex.props(styles.meter)} aria-hidden="true">
              {Array.from({length: 48}, (_, i) => <span key={i} {...stylex.props(styles.meterBar)} style={{height: \`\${8 + online(editing.day, START + ((END - START) * i) / 47) * 92}%\`}} />)}
            </div>
            <Slider label="Time" isLabelHidden min={START + 30} max={END - 30} step={15} value={editing.time} valueDisplay="none" formatValue={clock} onChange={(time: number) => move(editing.id, {time})} width="100%" />
            {neighbor(posts, editing) ? <p role="status" {...stylex.props(styles.closeNote)}>Less than an hour from “{neighbor(posts, editing)?.title}”</p> : null}
            <div {...stylex.props(styles.actions)}>
              <button type="button" aria-label="Delete this post" {...stylex.props(styles.secondary)} onClick={() => { setSheet(null); change(posts.filter(p => p.id !== editing.id), \`Deleted “\${editing.title}”\`); }}><Icon icon={Trash2Icon} size="sm" /></button>
              <button type="button" {...stylex.props(styles.primary, styles.wide)} onClick={() => setSheet(null)}>Done</button>
            </div>
          </div>
        ) : null}
      </BottomSheet>

      <BottomSheet height="hug" label="Add a post" isOpen={sheet?.kind === 'add'} onOpenChange={o => { if (!o) setSheet(null); }}>
        {sheet?.kind === 'add' ? (
          <div style={TOKENS} {...stylex.props(styles.sheet)}>
            <Heading level={2}>{DAYS[sheet.day]}, {clock(sheet.time)}</Heading>
            <p {...stylex.props(styles.sub)}>{Math.round(online(sheet.day, sheet.time) * 100)}% of followers online. Which idea goes here?</p>
            <ul {...stylex.props(styles.list)}>
              {IDEAS.filter(i => !posts.some(p => p.title === i.title)).map(idea => (
                <li key={idea.title}>
                  <button type="button" {...stylex.props(styles.row, styles.rowFlush)} onClick={() => add(idea, sheet)}>
                    <Thumb art={idea.art} size={60} />
                    <span {...stylex.props(styles.rowText)}>
                      <span {...stylex.props(styles.rowTitle)}>{idea.title}</span>
                      <span {...stylex.props(styles.sub)}>For {PLATFORMS[idea.platform].name}</span>
                    </span>
                    <span {...stylex.props(styles.plus)}><Icon icon={PlusIcon} size="sm" /></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

function DayPicker({value, onPick}: {value: number; onPick: (d: number) => void}) {
  return (
    <div role="radiogroup" aria-label="Day" {...stylex.props(styles.picker)}>
      {DAYS.map((d, i) => (
        <button key={d} type="button" role="radio" aria-checked={value === i} aria-label={d} {...stylex.props(styles.pick, value === i && styles.pickOn)} onClick={() => onPick(i)}>{d.slice(0, 3)}</button>
      ))}
    </div>
  );
}

/** One soft column per day; darker where more followers are online. */
function Heat({day}: {day: number}) {
  return (
    <svg viewBox={\`0 0 700 \${BOARD_PX}\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(styles.heat)}>
      <defs>
        {DAYS.map((d, i) => (
          <linearGradient key={d} id={\`cadenza-heat-\${i}\`} x1="0" y1="0" x2="0" y2="1">
            {Array.from({length: 18}, (_, h) => <stop key={h} offset={h / 17} stopColor="var(--heat)" stopOpacity={0.06 + online(i, START + ((END - START) * h) / 17) * 0.72} />)}
          </linearGradient>
        ))}
      </defs>
      {DAYS.map((d, i) => (
        <g key={d}>
          <rect x={i * 100 + 3} width="94" height={BOARD_PX} fill="var(--ground)" />
          <rect x={i * 100 + 3} width="94" height={BOARD_PX} fill={\`url(#cadenza-heat-\${i})\`} opacity={i === day ? 1 : 0.62} />
        </g>
      ))}
    </svg>
  );
}

function Glyph({platform}: {platform: Platform}) {
  return (
    <svg width="60%" height="60%" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {platform === 'lens' ? <><circle cx="8" cy="8" r="5.500" /><circle cx="8" cy="8" r="1.500" fill="#fff" /></> : null}
      {platform === 'pulse' ? <path d="M1.500 9h3l2-6 3 10 2-4h3" /> : null}
      {platform === 'echo' ? <path d="M3 6.500v3M6.300 3.500v9M9.700 5.500v5M13 7v2" /> : null}
      {platform === 'boards' ? <path d="M2.500 2.500h4.500v7H2.500zM10 2.500h3.500V6H10zM10 9h3.500v4.500H10zM2.500 12.500H7" /> : null}
    </svg>
  );
}

/** A fermata over a waveform's worth of bars. */
function Mark() {
  return (
    <svg width="46" height="40" viewBox="0 0 46 40" role="img" aria-label="Cadenza">
      <path d="M4 25a19 19 0 0 1 38 0" fill="none" stroke="var(--fill)" strokeWidth="6" strokeLinecap="round" /><circle cx="23" cy="25" r="5" fill="var(--heat)" />
      <path d="M4 36h38" stroke="var(--fill)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function Thumb({art, size}: {art: Art; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" {...stylex.props(styles.thumb)}>
      {art === 'cello' ? (
        <>
          <rect width="64" height="64" fill="#F2B95A" />
          <path d="M30 2h5v24h-5z" fill="#3B1A12" /><path d="M32.500 22c8 0 10 5 8.500 10-1 3-1 5 1 8 4 7 1 18-9.500 18S19 47 23 40c2-3 2-5 1-8-1.500-5 .5-10 8.500-10z" fill="#8E3517" />
          <path d="M27 38q-2 4 0 8M38 38q2 4 0 8" stroke="#3B1A12" strokeWidth="1.800" fill="none" /><path d="M31 6v44M34 6v44" stroke="#F8E3B8" strokeWidth=".9" /><path d="M29 49h7v3h-7z" fill="#3B1A12" /><path d="M6 54 58 30" stroke="#FFF6DF" strokeWidth="2.500" />
        </>
      ) : null}
      {art === 'keys' ? (
        <>
          <rect width="64" height="64" fill="#223A5E" /><path d="M0 24h64v40H0z" fill="#F7F3EA" /><path d="M13 24v40M26 24v40M39 24v40M52 24v40" stroke="#B9B2A3" strokeWidth="1.500" />
          <path d="M8 24h9v23H8zM22 24h9v23h-9zM47 24h9v23h-9z" fill="#16181D" /><circle cx="32.500" cy="54" r="3.500" fill="#E8488F" /><circle cx="50" cy="13" r="6" fill="#F2B95A" />
        </>
      ) : null}
      {art === 'score' ? (
        <>
          <rect width="64" height="64" fill="#CFE0D5" /><path d="M10 8h44v50H10z" fill="#FFFDF6" transform="rotate(-5 32 32)" />
          <g transform="rotate(-5 32 32)" stroke="#59564F" strokeWidth="1"><path d="M15 18h34M15 22h34M15 26h34M15 40h34M15 44h34M15 48h34" /><g fill="#1F1D1A" stroke="none"><circle cx="21" cy="25" r="2.600" /><circle cx="30" cy="21" r="2.600" /><circle cx="40" cy="23" r="2.600" /><circle cx="25" cy="46" r="2.600" /><circle cx="38" cy="42" r="2.600" /></g><path d="M18 34q14-7 28 0" stroke="#D6286F" strokeWidth="2.500" fill="none" strokeLinecap="round" /></g>
        </>
      ) : null}
      {art === 'metronome' ? (
        <>
          <rect width="64" height="64" fill="#E9695A" /><path d="M24 10h16l9 46H15z" fill="#4A1E19" /><path d="M27 15h10l5 27H22z" fill="#F6D9B0" /><path d="M32 42 45 12" stroke="#1F0E0B" strokeWidth="2" /><path d="M38 21l6 2.500-2.500 6-6-2.500z" fill="#1F0E0B" />
        </>
      ) : null}
      {art === 'stage' ? (
        <>
          <rect width="64" height="64" fill="#2A1540" /><path d="M32 0 10 52h44z" fill="#F6D36B" opacity=".55" /><ellipse cx="32" cy="53" rx="24" ry="6" fill="#F6D36B" /><path d="M0 0h12q2 30-6 64H0zM64 0H52q-2 30 6 64h6z" fill="#B3224F" /><circle cx="32" cy="29" r="5" fill="#1A0C2A" /><path d="M24 52q0-16 8-16t8 16z" fill="#1A0C2A" />
        </>
      ) : null}
      {art === 'rosin' ? (
        <>
          <rect width="64" height="64" fill="#3F7F86" /><circle cx="32" cy="34" r="19" fill="#5B2A0E" /><circle cx="32" cy="34" r="14" fill="#E08A1E" /><path d="M23 30q8-8 17-3" stroke="#FFD58A" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M4 16 60 8" stroke="#F4EBDD" strokeWidth="3.500" />
        </>
      ) : null}
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  emptyText: {margin: 0, fontSize: '16px', lineHeight: '23px', color: 'var(--color-text-secondary)'},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  secondary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '18px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  pad: {paddingBottom: '16px'},
  head: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '16px', paddingTop: '14px', paddingBottom: '10px'},
  title: {margin: 0, fontSize: '30px', lineHeight: '36px', fontWeight: 700, letterSpacing: '-0.025em'},
  boardWrap: {display: 'flex', paddingInlineEnd: '10px'},
  axis: {position: 'relative', width: '50px', flexShrink: 0, marginTop: '52px'},
  axisLabel: {position: 'absolute', right: '6px', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  boardMain: {flex: 1, minWidth: 0},
  dayHead: {display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', height: '52px'},
  day: {display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 0, borderWidth: 0, borderRadius: '10px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '17px', cursor: 'pointer', ...focus},
  dayOn: {color: 'var(--color-text-primary)', fontWeight: 700},
  dayNumber: {display: 'grid', placeItems: 'center', width: '30px', height: '30px', borderRadius: '50%', fontSize: '16px', fontWeight: 600, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  dayNumberOn: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  board: {position: 'relative', borderRadius: '10px', overflow: 'hidden'},
  heat: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  pin: {position: 'absolute', display: 'grid', placeItems: 'center', width: '44px', height: '44px', marginInlineStart: '-22px', marginTop: '-22px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', touchAction: 'none', cursor: 'grab', ...focus},
  pinHeld: {zIndex: 3, transform: 'scale(1.35)', cursor: 'grabbing'},
  dot: {display: 'grid', placeItems: 'center', width: '30px', height: '30px', borderRadius: '50%', boxShadow: '0 0 0 2px #fff, 0 2px 6px rgba(40, 6, 24, 0.35)'},
  dotClose: {boxShadow: '0 0 0 2px #fff, 0 0 0 4px var(--close)'},
  slot: {position: 'absolute', display: 'grid', placeItems: 'center', width: '44px', height: '44px', marginInlineStart: '-22px', marginTop: '-22px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', cursor: 'pointer', ...focus},
  slotRing: {display: 'grid', placeItems: 'center', width: '32px', height: '32px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--plum)', backgroundColor: 'var(--color-background-surface)', color: 'var(--plum)'},
  section: {paddingTop: '16px'},
  h2: {margin: 0, paddingInline: '16px', paddingBottom: '6px', fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  none: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '12px', paddingInline: '16px'},
  row: {display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '76px', paddingInline: '16px', paddingBlock: 0, borderWidth: 0, backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  rowFlush: {paddingInline: 0},
  rowText: {display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, minWidth: 0},
  rowTitle: {fontSize: '16px', lineHeight: '21px', fontWeight: 650},
  rowSub: {display: 'flex', alignItems: 'center', gap: '7px'},
  tiny: {display: 'grid', placeItems: 'center', width: '20px', height: '20px', borderRadius: '50%'},
  chevron: {color: 'var(--color-text-secondary)'},
  plus: {display: 'grid', placeItems: 'center', width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--tint)', color: 'var(--plum)'},
  thumb: {display: 'block', flexShrink: 0, borderRadius: '14px'},
  warn: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '44px', paddingInlineStart: '88px', paddingInlineEnd: '6px', color: 'var(--close)', fontSize: '15px', fontWeight: 600},
  warnButton: {height: '44px', paddingInline: '10px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, textDecorationLine: 'underline', textUnderlineOffset: '3px', cursor: 'pointer', ...focus},
  bar: {flexShrink: 0, paddingInline: '16px', paddingTop: '10px', paddingBottom: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  wide: {width: '100%', flex: 1},
  sheetTop: {display: 'flex', alignItems: 'center', gap: '14px', paddingBottom: '8px'},
  picker: {display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px'},
  pick: {height: '46px', padding: 0, borderWidth: 0, borderRadius: '14px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '14px', fontWeight: 600, cursor: 'pointer', ...focus},
  pickOn: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  when: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', margin: 0, paddingTop: '10px', fontSize: '24px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  meter: {display: 'flex', alignItems: 'flex-end', gap: '2px', height: '56px'},
  meterBar: {flex: 1, borderRadius: '2px', backgroundColor: 'var(--heat)', transitionProperty: 'height', transitionDuration: '200ms'},
  closeNote: {margin: 0, color: 'var(--close)', fontSize: '15px', lineHeight: '21px', fontWeight: 600},
  actions: {display: 'flex', gap: '10px', paddingTop: '10px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '88px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};