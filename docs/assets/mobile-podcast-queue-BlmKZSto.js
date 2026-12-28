var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Earmark: a podcast queue planned against the clock.
 *
 * Frame: one phone column. When you'll finish | the queue as a timetable, cut
 * by the time you get home | the player, docked in thumb reach.
 *
 * Every start time, the finish time and the place of the "home" line come from
 * one ordered list, the playback speed and what is left of the episode playing
 * now. Reorder, speed up, archive or add and all of them move.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page.
 *
 * Container policy: rows on the page surface. The player is the only panel and
 * stays dark in both schemes, like the artwork.
 *
 * Fixture policy: fixed episodes, and it is always 4:10 PM.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ArchiveIcon, CheckIcon, GripVerticalIcon, HouseIcon, MinusIcon, MoonIcon, PauseIcon, PlayIcon, PlusIcon} from 'lucide-react';

// ============= EPISODES =============

type Show = 'signal' | 'ledger' | 'night' | 'salt' | 'harbor' | 'field' | 'orbit' | 'desk';

interface Episode {
  id: string;
  show: Show;
  title: string;
  /** Full length and how much has been heard, in minutes. */
  length: number;
  heard: number;
}

const SHOWS: Record<Show, string> = {
  signal: 'Signal & Noise',
  ledger: 'Ledger Lines',
  night: 'Night Static',
  salt: 'Salt & Acid',
  harbor: 'Cold Harbor Road',
  field: 'Small Field Guide',
  orbit: 'Slow Orbit',
  desk: 'The Copy Desk',
};

const QUEUE: Episode[] = [
  {id: 'harbor', show: 'harbor', title: 'The keeper who stayed', length: 44, heard: 12},
  {id: 'salt', show: 'salt', title: 'Why your beans are bland', length: 31, heard: 0},
  {id: 'night', show: 'night', title: 'Numbers stations at 3 AM', length: 62, heard: 41},
  {id: 'ledger', show: 'ledger', title: 'The fugue nobody could play', length: 24, heard: 0},
  {id: 'orbit', show: 'orbit', title: 'Parking a telescope', length: 18, heard: 0},
  {id: 'field', show: 'field', title: 'Wrens, briefly', length: 12, heard: 0},
];

const MORE: Episode[] = [
  {id: 'desk', show: 'desk', title: 'The comma that cost a dairy', length: 38, heard: 0},
  {id: 'salt2', show: 'salt', title: 'A case for burnt onions', length: 27, heard: 0},
  {id: 'field2', show: 'field', title: 'Moss, unhurried', length: 9, heard: 0},
  {id: 'orbit2', show: 'orbit', title: 'What Voyager forgot', length: 46, heard: 0},
];

const NOW = 970;
const PLAYING = {show: 'signal' as Show, title: 'Compression artifacts', seconds: 41 * 60, start: 27 * 60};
const CHAPTERS = [
  {at: 0, name: 'A song sent by telegraph'},
  {at: 9 * 60, name: 'Throwing sound away'},
  {at: 22 * 60, name: 'The Suzanne Vega test'},
  {at: 33 * 60, name: 'Hearing what is missing'},
];
const SPEEDS = [1, 1.25, 1.5, 2];
const SLEEP = ['Off', '15 min', '30 min', 'End of episode'];

function clock(min: number) {
  const m = Math.round(min);
  return \`\${((Math.floor(m / 60) + 11) % 12) + 1}:\${String(m % 60).padStart(2, '0')}\`;
}

function span(min: number) {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  return h === 0 ? \`\${m} min\` : m % 60 === 0 ? \`\${h} hr\` : \`\${h} hr \${m % 60} min\`;
}

function mmss(s: number) {
  return \`\${Math.floor(s / 60)}:\${String(Math.floor(s % 60)).padStart(2, '0')}\`;
}

const WAVE = Array.from({length: 56}, (_, i) => 0.28 + 0.72 * Math.abs(Math.sin(i * 0.83) * Math.cos(i * 0.31 + 1)));

const TOKENS = {
  '--ember': 'light-dark(#C03A0B, #FF8A5C)',
  '--fill': '#FF6B35',
  '--on-fill': '#1B1A2E',
  '--ember-tint': 'light-dark(#FFEDE5, #3D2218)',
  '--player': 'light-dark(#1B1A2E, #2A2842)',
} as CSSProperties;

// ============= SCREEN =============

export default function MobilePodcastQueueTemplate() {
  const [queue, setQueue] = useState(QUEUE);
  const [speed, setSpeed] = useState(1);
  const [home, setHome] = useState(1065);
  const [position, setPosition] = useState(PLAYING.start);
  const [playing, setPlaying] = useState(false);
  const [sleep, setSleep] = useState('Off');
  const [sheet, setSheet] = useState<'add' | 'player' | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const rows = useRef(new Map<string, HTMLLIElement>());
  const drag = useRef({id: '', grab: 0, y: 0});

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setPosition(p => Math.min(PLAYING.seconds, p + 1)), 1000 / speed);
    return () => window.clearInterval(t);
  }, [playing, speed]);

  const nowLeft = (PLAYING.seconds - position) / 60 / speed;
  let at = NOW + nowLeft;
  const timed = queue.map(e => {
    const start = at;
    const takes = (e.length - e.heard) / speed;
    at += takes;
    return {...e, start, takes, end: at};
  });
  const done = at;
  /** The first episode that is still going when you get home. */
  const cutIndex = timed.findIndex(e => e.end > home);
  const cut = cutIndex === -1 ? null : timed[cutIndex];

  // The held row follows the finger; the others make room as it passes them.
  const settle = () => {
    const el = rows.current.get(drag.current.id);
    if (!el) return;
    el.style.transform = 'none';
    el.style.transform = \`translateY(\${drag.current.y - drag.current.grab - el.getBoundingClientRect().top}px)\`;
  };
  useLayoutEffect(() => {
    if (dragging) settle();
  });

  const swap = (id: string, by: number) => {
    setQueue(q => {
      const from = q.findIndex(e => e.id === id);
      const to = from + by;
      if (from === -1 || to < 0 || to >= q.length) return q;
      const next = [...q];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };
  const grab = (e: PointerEvent<HTMLButtonElement>, id: string) => {
    const el = rows.current.get(id);
    if (!el) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {id, grab: e.clientY - el.getBoundingClientRect().top, y: e.clientY};
    setDragging(id);
  };
  const middle = (i: number) => {
    const r = queue[i] ? rows.current.get(queue[i].id)?.getBoundingClientRect() : undefined;
    return r ? r.top + r.height / 2 : null;
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    drag.current.y = e.clientY;
    settle();
    const i = queue.findIndex(q => q.id === dragging);
    const below = middle(i + 1);
    const above = middle(i - 1);
    if (below !== null && e.clientY > below) swap(dragging, 1);
    else if (above !== null && e.clientY < above) swap(dragging, -1);
  };
  const drop = () => {
    const el = rows.current.get(drag.current.id);
    if (el) el.style.transform = '';
    setDragging(null);
  };
  const nudge = (e: KeyboardEvent, id: string) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    swap(id, e.key === 'ArrowUp' ? -1 : 1);
  };

  const archive = (ep: Episode) => {
    const before = queue;
    setToast({text: \`Archived \${ep.title}\`, undo: () => setQueue(before)});
    setQueue(q => q.filter(x => x.id !== ep.id));
  };

  const homeLine = (
    <li key="home" {...stylex.props(styles.home)}>
      <span {...stylex.props(styles.homeTime)}>{clock(home)}</span>
      <span {...stylex.props(styles.homeIcon)}><Icon icon={HouseIcon} size="md" /></span>
      <span {...stylex.props(styles.text)}>
        <span {...stylex.props(styles.homeTitle)}>Home</span>
        <span {...stylex.props(styles.epShow)}>
          {cut === null ? 'You’ll hear it all' : cut.start >= home ? 'A clean stop' : \`Stops with \${Math.round(cut.end - home)} min left\`}
        </span>
      </span>
      <button type="button" aria-label="Home 5 minutes earlier" {...stylex.props(styles.iconButton, styles.ember)} onClick={() => setHome(h => Math.max(NOW + 15, h - 5))}><Icon icon={MinusIcon} size="sm" /></button>
      <button type="button" aria-label="Home 5 minutes later" {...stylex.props(styles.iconButton, styles.ember)} onClick={() => setHome(h => Math.min(NOW + 360, h + 5))}><Icon icon={PlusIcon} size="sm" /></button>
    </li>
  );

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll, styles.pad)}>
          <header {...stylex.props(styles.head)}>
            <div {...stylex.props(styles.headTop)}>
              <Mark />
              <button type="button" {...stylex.props(styles.add)} onClick={() => setSheet('add')}><Icon icon={PlusIcon} size="sm" />Add</button>
            </div>
            <h1 {...stylex.props(styles.title)}>Done by <span {...stylex.props(styles.titleTime)}>{clock(done)}</span></h1>
            <div {...stylex.props(styles.headRow)}>
              <p {...stylex.props(styles.sub)}>{span(done - NOW)} left</p>
              <div role="radiogroup" aria-label="Playback speed" {...stylex.props(styles.speeds)}>
                {SPEEDS.map(s => (
                  <button key={s} type="button" role="radio" aria-checked={speed === s} {...stylex.props(styles.speed, speed === s && styles.speedOn)} onClick={() => setSpeed(s)}>{s}×</button>
                ))}
              </div>
            </div>
          </header>

          {queue.length === 0 ? (
            <div {...stylex.props(styles.empty)}>
              <Mark big />
              <Heading level={2}>Nothing after this one</Heading>
              <p {...stylex.props(styles.emptyText)}>Playback stops at {clock(done)}.</p>
              <button type="button" {...stylex.props(styles.primary)} onClick={() => setSheet('add')}>Find an episode</button>
            </div>
          ) : (
            <ol {...stylex.props(styles.list)}>
              {timed.map((e, i) => {
                const later = cutIndex !== -1 && i > cutIndex;
                const held = dragging === e.id;
                return [
                  i === cutIndex && e.start >= home ? homeLine : null,
                  <li
                    key={e.id}
                    ref={el => {
                      if (el) rows.current.set(e.id, el);
                      else rows.current.delete(e.id);
                    }}
                    {...stylex.props(styles.row, held && styles.rowHeld)}
                  >
                    <span {...stylex.props(styles.time, later && styles.quiet)}>{clock(e.start)}<span {...stylex.props(styles.takes)}>{Math.round(e.takes)} min</span></span>
                    <span {...stylex.props(styles.art, later && styles.artLater)}>
                      <Cover show={e.show} size={60} />
                      {e.heard > 0 ? <span role="img" aria-label={\`\${e.heard} minutes in\`} {...stylex.props(styles.heard)}><span {...stylex.props(styles.heardFill)} style={{width: \`\${(e.heard / e.length) * 100}%\`}} /></span> : null}
                    </span>
                    <span {...stylex.props(styles.text)}>
                      <span {...stylex.props(styles.epTitle, later && styles.quiet)}>{e.title}</span>
                      <span {...stylex.props(styles.epShow)}>{SHOWS[e.show]}</span>
                    </span>
                    <button type="button" aria-label={\`Archive \${e.title}\`} {...stylex.props(styles.ghost)} onClick={() => archive(e)}><Icon icon={ArchiveIcon} size="sm" /></button>
                    <button
                      type="button"
                      aria-label={\`Move \${e.title}, number \${i + 1} of \${queue.length}. Use the arrow keys.\`}
                      {...stylex.props(styles.ghost, styles.grip)}
                      onPointerDown={ev => grab(ev, e.id)}
                      onPointerMove={move}
                      onPointerUp={drop}
                      onPointerCancel={drop}
                      onKeyDown={ev => nudge(ev, e.id)}
                    >
                      <Icon icon={GripVerticalIcon} size="sm" />
                    </button>
                  </li>,
                  i === cutIndex && e.start < home ? homeLine : null,
                ];
              })}
              {cutIndex === -1 ? homeLine : null}
            </ol>
          )}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>

        <section aria-label="Now playing" {...stylex.props(styles.player)}>
          <div {...stylex.props(styles.playerRow)}>
            <button type="button" aria-label="Open the player" {...stylex.props(styles.playerOpen)} onClick={() => setSheet('player')}>
              <Cover show={PLAYING.show} size={56} />
              <span {...stylex.props(styles.playerText)}>
                <span {...stylex.props(styles.playerTitle)}>{PLAYING.title}</span>
                <span {...stylex.props(styles.playerSub)}>{SHOWS[PLAYING.show]}</span>
              </span>
            </button>
            <button type="button" aria-label={playing ? 'Pause' : 'Play'} {...stylex.props(styles.play)} onClick={() => setPlaying(p => !p)}><Icon icon={playing ? PauseIcon : PlayIcon} size="md" /></button>
          </div>
          <Scrubber position={position} onSeek={setPosition} />
        </section>
      </main>

      <BottomSheet height="hug" label="Add an episode" isOpen={sheet === 'add'} onOpenChange={o => { if (!o) setSheet(null); }}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>Add to the queue</Heading>
          <ul {...stylex.props(styles.list)}>
            {MORE.map(e => {
              const has = queue.some(q => q.id === e.id);
              return (
                <li key={e.id} {...stylex.props(styles.addRow)}>
                  <Cover show={e.show} size={52} />
                  <span {...stylex.props(styles.text)}>
                    <span {...stylex.props(styles.epTitle)}>{e.title}</span>
                    <span {...stylex.props(styles.epShow)}>{has ? 'In your queue' : \`\${span(e.length / speed)}, done by \${clock(done + e.length / speed)}\`}</span>
                  </span>
                  <button type="button" aria-label={has ? \`Remove \${e.title}\` : \`Add \${e.title}\`} {...stylex.props(styles.iconButton, styles.addToggle, has && styles.addToggleOn)} onClick={() => setQueue(q => (has ? q.filter(x => x.id !== e.id) : [...q, e]))}>
                    <Icon icon={has ? CheckIcon : PlusIcon} size="sm" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </BottomSheet>

      <BottomSheet height="hug" label="Now playing" isOpen={sheet === 'player'} onOpenChange={o => { if (!o) setSheet(null); }}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <div {...stylex.props(styles.bigArt)}><Cover show={PLAYING.show} size={208} /></div>
          <div {...stylex.props(styles.bigText)}>
            <Heading level={2}>{PLAYING.title}</Heading>
            <p {...stylex.props(styles.sub)}>{SHOWS[PLAYING.show]}, ends at {clock(NOW + nowLeft)}</p>
          </div>
          <ol {...stylex.props(styles.list)}>
            {CHAPTERS.map((c, i) => {
              const next = CHAPTERS[i + 1]?.at ?? PLAYING.seconds;
              const on = position >= c.at && position < next;
              return (
                <li key={c.name}>
                  <button type="button" aria-current={on ? 'true' : undefined} {...stylex.props(styles.chapter, on && styles.chapterOn)} onClick={() => setPosition(c.at)}>
                    {c.name}
                    <span {...stylex.props(styles.chapterTime)}>{mmss(c.at)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div {...stylex.props(styles.sleepHead)}><Icon icon={MoonIcon} size="sm" />Sleep timer</div>
          <div role="radiogroup" aria-label="Sleep timer" {...stylex.props(styles.sleeps)}>
            {SLEEP.map(s => (
              <button key={s} type="button" role="radio" aria-checked={sleep === s} {...stylex.props(styles.sleep, sleep === s && styles.sleepOn)} onClick={() => setSleep(s)}>{s}</button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

function Scrubber({position, onSeek}: {position: number; onSeek: (s: number) => void}) {
  const ratio = position / PLAYING.seconds;
  const seek = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onSeek(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * PLAYING.seconds));
  };
  return (
    <div {...stylex.props(styles.scrub)}>
      <span {...stylex.props(styles.scrubTime)}>{mmss(position)}</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Position"
        aria-valuemin={0}
        aria-valuemax={PLAYING.seconds}
        aria-valuenow={position}
        aria-valuetext={mmss(position)}
        {...stylex.props(styles.wave)}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); seek(e); }}
        onPointerMove={e => { if (e.buttons === 1) seek(e); }}
        onKeyDown={e => {
          if (e.key === 'ArrowRight') onSeek(Math.min(PLAYING.seconds, position + 30));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, position - 30));
        }}
      >
        {WAVE.map((h, i) => <span key={i} {...stylex.props(styles.bar, i / WAVE.length < ratio && styles.barOn)} style={{height: \`\${h * 100}%\`}} />)}
      </div>
      <span {...stylex.props(styles.scrubTime, styles.scrubEnd)}>-{mmss(PLAYING.seconds - position)}</span>
    </div>
  );
}

/** A page with its corner folded over. */
function Mark({big = false}: {big?: boolean}) {
  return (
    <svg width={big ? 76 : 36} height={big ? 76 : 36} viewBox="0 0 34 34" role="img" aria-label="Earmark">
      <path d="M8 2h12l10 10v14a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z" fill="var(--fill)" />
      <path d="M20 2v7a3 3 0 0 0 3 3h7z" fill="#8F2D08" />
      <path d="M12 14.500v10l8.500-5z" fill="#fff" />
    </svg>
  );
}

function Cover({show, size}: {show: Show; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" {...stylex.props(styles.block)} style={{borderRadius: size > 100 ? 24 : 12}}>
      {show === 'signal' ? (
        <>
          <rect width="64" height="64" fill="#FF6B35" />
          <g fill="none" stroke="#1B1A2E" strokeWidth="4.500"><circle cy="64" r="16" /><circle cy="64" r="28" /><circle cy="64" r="40" /><circle cy="64" r="52" /></g>
          <circle cx="47" cy="17" r="8" fill="#FFE9C9" />
        </>
      ) : null}
      {show === 'ledger' ? (
        <>
          <rect width="64" height="64" fill="#F3E3C3" />
          <path d="M0 20h64M0 28h64M0 36h64M0 44h64" stroke="#5B2333" strokeWidth="1.500" />
          <g fill="#5B2333"><ellipse cx="17" cy="44" rx="6" ry="4.500" transform="rotate(-20 17 44)" /><ellipse cx="42" cy="36" rx="6" ry="4.500" transform="rotate(-20 42 36)" /><path d="M20.500 43V16l27-7v26H45V18l-22 6v19z" /></g>
        </>
      ) : null}
      {show === 'night' ? (
        <>
          <rect width="64" height="64" fill="#141B3C" />
          <circle cx="32" cy="27" r="16" fill="#F6E27A" />
          <path d="M0 40h64M0 46h64M0 52h64M0 58h64" stroke="#4E63C9" strokeWidth="3" />
          <path d="M14 34h36M20 28h26" stroke="#141B3C" strokeWidth="2" />
        </>
      ) : null}
      {show === 'salt' ? (
        <>
          <rect width="64" height="64" fill="#0F7A5C" />
          <circle cx="32" cy="34" r="22" fill="#FFD23F" /><circle cx="32" cy="34" r="18" fill="#FFF3C4" />
          <g fill="#FFD23F">{[0, 60, 120, 180, 240, 300].map(a => <path key={a} d="M32 31.500 25.500 20Q32 16 38.500 20z" transform={\`rotate(\${a} 32 34)\`} />)}</g>
        </>
      ) : null}
      {show === 'harbor' ? (
        <>
          <rect width="64" height="64" fill="#9CC6D8" />
          <path d="M34 15 0 4v20zM34 15 64 6v16z" fill="#FFF2B8" />
          <path d="M28 20h12l4 32H24z" fill="#fff" /><path d="M27 29h14l1 8H26z" fill="#D6402B" /><path d="M29 11h10v9H29z" fill="#22384A" /><path d="M27 11h14l-7-6z" fill="#D6402B" />
          <path d="M0 50q8-5 16 0t16 0 16 0 16 0v14H0z" fill="#22384A" />
        </>
      ) : null}
      {show === 'field' ? (
        <>
          <rect width="64" height="64" fill="#E9B7A7" />
          <path d="M12 38q2-16 20-16 6 0 10-6l3 6q7 1 8 6l-7 3q-2 15-19 15-9 0-15-8z" fill="#7A3B2A" /><path d="M12 38 6 20l10 8z" fill="#5E2A1C" /><circle cx="43" cy="25" r="1.800" fill="#fff" />
          <path d="M28 46v9M35 45v10" stroke="#5E2A1C" strokeWidth="2" /><path d="M0 55h64v9H0z" fill="#4E7044" />
        </>
      ) : null}
      {show === 'orbit' ? (
        <>
          <rect width="64" height="64" fill="#5B3FA8" />
          <circle cx="32" cy="32" r="13" fill="#FFB8D9" /><path d="M22 25q10 6 20-1" stroke="#E07FB2" strokeWidth="3" fill="none" />
          <ellipse cx="32" cy="32" rx="27" ry="8" fill="none" stroke="#fff" strokeWidth="2.500" transform="rotate(-22 32 32)" strokeDasharray="52 24" strokeDashoffset="-8" /><circle cx="54" cy="15" r="3.500" fill="#fff" />
        </>
      ) : null}
      {show === 'desk' ? (
        <>
          <rect width="64" height="64" fill="#D9E021" />
          <path d="M37 18a10 10 0 1 0-6 18q-1 8-9 12 19-3 22-20 1-6-7-10z" fill="#1C1C1C" /><path d="M14 56h36" stroke="#D6402B" strokeWidth="3" />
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
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', paddingInline: '36px', paddingTop: '56px', textAlign: 'center'},
  emptyText: {margin: 0, fontSize: '16px', lineHeight: '23px', color: 'var(--color-text-secondary)'},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  pad: {paddingBottom: '16px'},
  head: {paddingInline: '16px', paddingTop: '12px', paddingBottom: '8px'},
  headTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '44px'},
  add: {display: 'flex', alignItems: 'center', gap: '6px', height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--ember-tint)', color: 'var(--ember)', fontSize: '15px', fontWeight: 650, cursor: 'pointer', ...focus},
  title: {margin: 0, paddingTop: '12px', fontSize: '40px', lineHeight: '46px', fontWeight: 700, letterSpacing: '-0.03em'},
  titleTime: {color: 'var(--ember)', fontVariantNumeric: 'tabular-nums'},
  headRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'},
  speeds: {display: 'flex', marginInlineEnd: '-8px'},
  speed: {minWidth: '44px', height: '44px', paddingInline: '9px', paddingBlock: 0, borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '15px', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', ...focus},
  speedOn: {color: 'var(--color-text-primary)', fontWeight: 700, textDecorationLine: 'underline', textDecorationThickness: '3px', textUnderlineOffset: '6px', textDecorationColor: 'var(--fill)'},
  row: {position: 'relative', display: 'flex', alignItems: 'center', height: '84px', paddingInlineStart: '16px', paddingInlineEnd: '4px', backgroundColor: 'var(--color-background-surface)'},
  rowHeld: {zIndex: 2, boxShadow: '0 10px 28px rgba(0, 0, 0, 0.24)', borderRadius: '16px'},
  time: {width: '56px', flexShrink: 0, fontSize: '16px', lineHeight: '21px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)'},
  artLater: {opacity: 0.6},
  text: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, paddingInlineStart: '12px'},
  epTitle: {fontSize: '16px', lineHeight: '21px', fontWeight: 650, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden'},
  epShow: {fontSize: '14px', lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  takes: {display: 'block', fontSize: '14px', lineHeight: '19px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  art: {position: 'relative', flexShrink: 0},
  heard: {position: 'absolute', insetInline: '7px', bottom: '7px', height: '5px', borderRadius: '3px', backgroundColor: 'rgba(16, 14, 32, 0.62)', boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.5)', overflow: 'hidden'},
  heardFill: {display: 'block', height: '100%', backgroundColor: 'var(--fill)'},
  ghost: {display: 'grid', placeItems: 'center', width: '38px', height: '52px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '12px', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'var(--color-text-secondary)', cursor: 'pointer', ...focus},
  grip: {touchAction: 'none', cursor: 'grab'},
  ember: {color: 'var(--ember)'},
  home: {display: 'flex', alignItems: 'center', height: '66px', paddingInlineStart: '16px', paddingInlineEnd: '6px', marginBlock: '4px', backgroundColor: 'var(--ember-tint)'},
  homeTime: {width: '56px', flexShrink: 0, fontSize: '16px', fontWeight: 700, color: 'var(--ember)', fontVariantNumeric: 'tabular-nums'},
  homeIcon: {display: 'grid', placeItems: 'center', width: '60px', flexShrink: 0, color: 'var(--ember)'},
  homeTitle: {fontSize: '16px', lineHeight: '21px', fontWeight: 700},
  player: {flexShrink: 0, padding: '14px', borderStartStartRadius: '24px', borderStartEndRadius: '24px', backgroundColor: 'var(--player)', color: '#fff'},
  playerRow: {display: 'flex', alignItems: 'center', gap: '10px'},
  playerOpen: {display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0, padding: 0, borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid #fff'}, outlineOffset: '2px'},
  playerText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  playerTitle: {fontSize: '17px', lineHeight: '23px', fontWeight: 650, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  playerSub: {fontSize: '15px', lineHeight: '20px', color: '#C6C4DC'},
  play: {display: 'grid', placeItems: 'center', width: '56px', height: '56px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.95)'}, outline: {default: 'none', ':focus-visible': '2px solid #fff'}, outlineOffset: '2px'},
  scrub: {display: 'flex', alignItems: 'center', gap: '10px', paddingTop: '8px'},
  scrubTime: {width: '40px', fontSize: '14px', color: '#C6C4DC', fontVariantNumeric: 'tabular-nums'},
  scrubEnd: {textAlign: 'end', width: '46px'},
  wave: {display: 'flex', alignItems: 'center', gap: '2px', flex: 1, height: '44px', boxSizing: 'border-box', paddingBlock: '10px', touchAction: 'none', cursor: 'pointer', borderRadius: '8px', outline: {default: 'none', ':focus-visible': '2px solid #fff'}},
  bar: {flex: 1, borderRadius: '2px', backgroundColor: '#6A6790'},
  barOn: {backgroundColor: 'var(--fill)'},
  addRow: {display: 'flex', alignItems: 'center', height: '72px'},
  addToggle: {backgroundColor: 'var(--ember-tint)', color: 'var(--ember)'},
  addToggleOn: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)'},
  bigArt: {display: 'flex', justifyContent: 'center', paddingBlock: '4px 8px'},
  bigText: {textAlign: 'center', paddingBottom: '4px'},
  chapter: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: '46px', paddingInline: '12px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '16px', cursor: 'pointer', ...focus},
  chapterOn: {backgroundColor: 'var(--ember-tint)', color: 'var(--ember)', fontWeight: 650},
  chapterTime: {fontSize: '15px', fontVariantNumeric: 'tabular-nums'},
  sleepHead: {display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '8px', fontSize: '16px', fontWeight: 650},
  sleeps: {display: 'flex', flexWrap: 'wrap', gap: '8px'},
  sleep: {height: '44px', paddingInline: '14px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', cursor: 'pointer', ...focus},
  sleepOn: {backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontWeight: 650},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '150px', zIndex: 5, pointerEvents: 'none'},
});
`;export{e as default};