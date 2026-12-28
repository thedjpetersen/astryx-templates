var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Encore: the show you're standing in, from the current song to the last train.
 *
 * Frame: one phone column. The poster and the song playing now | set list,
 * floor plan or the night's times | tab bar.
 *
 * Marking the next song moves everything that depends on the clock: when each
 * song should start, when the band should finish, and whether the encore still
 * leaves time for the last train. The bar across the poster is the whole set,
 * one block per song, as wide as the song is long.
 * On the floor plan a meeting pin can be dragged and settles on the nearest
 * landmark; everyone's walk is measured to it.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page.
 *
 * Container policy: the photograph of the stage is the one picture, and its light
 * changes with each song. The rest is rows and a map.
 *
 * Fixture policy: one fixed show, 18 songs, four friends. No clocks.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon, FlagIcon, HeartIcon, ListMusicIcon, MapPinIcon, MoonIcon, SkipForwardIcon} from 'lucide-react';

// ============= THE SHOW =============

/** The photos live with the site, so the path follows wherever it is served from. */
function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

interface Song {
  id: string;
  name: string;
  /** Seconds. */
  long: number;
  /** Jumped ahead of where we guessed it. */
  early?: boolean;
}

const song = (name: string, m: number, s: number): Song => ({id: name, name, long: m * 60 + s});

const SONGS: Song[] = [
  song('Slow Fuse', 4, 12), song('Paper Tigers', 3, 38), song('Every Other Light', 4, 2), song('Wren', 3, 15),
  song('Glasshouse', 4, 48), song('Halfway to Reno', 3, 51), song('Neon Ritual', 4, 20), song('Static Bloom', 5, 6),
  song('Kerosene Summer', 3, 44), song('Good Dog', 3, 9), song('Low Tide', 5, 32), song('The Long Exposure', 4, 27),
  song('Copper Wire', 3, 36), song('Say It Twice', 4, 5), song('Velvet', 6, 10),
  song('Night Swimming Pool', 4, 30), song('Little Engines', 3, 48), song('All the Way Down', 7, 2),
];
const ENCORE_AT = 15;
const BREAK = 240;
/** 9:04 PM, in seconds. */
const START = (21 * 60 + 4) * 60;
const TALK = 35;
const TRAIN = (22 * 60 + 58) * 60;
const WALK_TO_TRAIN = 9 * 60;

function clock(sec: number) {
  const min = Math.floor(sec / 60);
  const h = Math.floor(min / 60);
  return \`\${((h + 11) % 12) + 1}:\${String(min % 60).padStart(2, '0')}\`;
}

function length(sec: number) {
  return \`\${Math.floor(sec / 60)}:\${String(sec % 60).padStart(2, '0')}\`;
}

type Spot = 'stage' | 'bar' | 'merch' | 'stairs' | 'gate';

const SPOTS: {id: Spot; name: string; at: [number, number]; note: string}[] = [
  {id: 'merch', name: 'Merch table', at: [62, 196], note: 'Quietest between songs'},
  {id: 'bar', name: 'The bar', at: [296, 128], note: 'Loud, easy to find'},
  {id: 'stairs', name: 'Balcony stairs', at: [298, 212], note: 'Good view of the floor'},
  {id: 'gate', name: 'Front doors', at: [180, 254], note: 'Best for the way home'},
  {id: 'stage', name: 'Stage left', at: [70, 92], note: 'Packed until the encore'},
];

const FRIENDS = [
  {id: 'maya', name: 'Maya', color: '#BE185D', at: [150, 118] as [number, number], doing: 'In the pit'},
  {id: 'diego', name: 'Diego', color: '#0F766E', at: [264, 112] as [number, number], doing: 'Getting water'},
  {id: 'priya', name: 'Priya', color: '#A16207', at: [92, 180] as [number, number], doing: 'Buying a shirt'},
  {id: 'sam', name: 'Sam', color: '#4338CA', at: [206, 176] as [number, number], doing: 'By the sound desk'},
];

function walk(a: [number, number], b: [number, number]) {
  const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  return d < 40 ? 0 : Math.max(1, Math.round(d / 52));
}

const TOKENS = {
  '--hot': 'light-dark(#B0420C, #FFA362)',
  '--hot-on': 'light-dark(#FFFFFF, #2B1204)',
  '--hot-tint': 'light-dark(#FCEBDF, #3A2114)',
  '--good': 'light-dark(#157347, #6ED6A0)',
  '--tight': 'light-dark(#B3261E, #FF9A92)',
  '--floor': 'light-dark(#F2EDE8, #1C1815)',
  '--wall': 'light-dark(#B5A89D, #625548)',
  '--room': 'light-dark(#FFFFFF, #2C2621)',
} as CSSProperties;

type Tab = 'set' | 'meet' | 'night';

// ============= SCREEN =============

export default function MobileConcertCompanion() {
  const [tab, setTab] = useState<Tab>('set');
  const [songs, setSongs] = useState(SONGS);
  const [now, setNow] = useState(7);
  const [loved, setLoved] = useState<string[]>(['Glasshouse']);
  const [showPlayed, setShowPlayed] = useState(false);
  const [spot, setSpot] = useState<Spot>('merch');
  const [after, setAfter] = useState('Low Tide');
  const [choosing, setChoosing] = useState(false);
  const [jump, setJump] = useState<string | null>(null);
  const [told, setTold] = useState<string | null>(null);

  useEffect(() => {
    if (told === null) return;
    const t = window.setTimeout(() => setTold(null), 3500);
    return () => window.clearTimeout(t);
  }, [told]);

  const current = songs[now];
  const next = songs[now + 1];
  const starts: number[] = [];
  let t = START;
  songs.forEach((s, i) => {
    if (i === ENCORE_AT) t += BREAK;
    starts.push(t);
    t += s.long + TALK;
  });
  const setEnds = starts[ENCORE_AT - 1] + songs[ENCORE_AT - 1].long;
  const showEnds = starts[songs.length - 1] + songs[songs.length - 1].long;
  const spare = Math.round((TRAIN - WALK_TO_TRAIN - showEnds) / 60);
  const meetIndex = songs.findIndex(s => s.id === after);
  const place = SPOTS.find(s => s.id === spot) ?? SPOTS[0];
  const total = songs.reduce((n, s) => n + s.long, 0);

  const love = (id: string) => setLoved(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));

  const playNow = (id: string) => {
    const i = songs.findIndex(s => s.id === id);
    if (i <= now) return;
    const moved = songs[i];
    const rest = songs.filter((_, n) => n !== i);
    rest.splice(now + 1, 0, {...moved, early: i > now + 1});
    setSongs(rest);
    setNow(now + 1);
    setJump(null);
    if (id === after) setAfter(rest[Math.min(rest.length - 1, now + 2)].id);
  };

  const meetPassed = meetIndex < now;

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <section aria-label="Playing now" {...stylex.props(styles.poster, tab !== 'set' && styles.posterSmall)}>
          <Stage beat={now} isSmall={tab !== 'set'} />
          <div {...stylex.props(styles.posterText)}>
            <p {...stylex.props(styles.band)}>Velvet Static<span {...stylex.props(styles.venue)}>The Foundry, Portland</span></p>
            <div {...stylex.props(styles.playing)}>
              <div {...stylex.props(styles.playingText)}>
                <h1 key={current.id} {...stylex.props(styles.song, tab !== 'set' && styles.songSmall)}>{current.name}</h1>
                <p {...stylex.props(styles.nth)}>{now >= ENCORE_AT ? 'Encore' : \`Song \${now + 1} of \${songs.length}\`}</p>
              </div>
              <button type="button" aria-pressed={loved.includes(current.id)} aria-label={\`Love \${current.name}\`} {...stylex.props(styles.love)} onClick={() => love(current.id)}><Icon icon={HeartIcon} size="lg" fill={loved.includes(current.id) ? 'currentColor' : 'none'} /></button>
            </div>
            <div {...stylex.props(styles.strip)} role="img" aria-label={\`\${now} of \${songs.length} songs played\`}>
              {songs.map((s, i) => <span key={s.id} {...stylex.props(styles.block, i < now && styles.blockDone, i === now && styles.blockNow, i === ENCORE_AT && styles.blockEncore)} style={{flexGrow: (s.long / total) * 100}} />)}
            </div>
          </div>
        </section>

        <div {...stylex.props(styles.scroll)} key={tab}>
          {tab === 'set' ? (
            <>
              <div {...stylex.props(styles.nextRow)}>
                <span {...stylex.props(styles.nextText)}>
                  <span {...stylex.props(styles.quiet)}>{next ? 'Probably next' : 'That’s the last one'}</span>
                  <span {...stylex.props(styles.nextName)}>{next ? next.name : 'Safe home'}</span>
                </span>
                {next ? <button type="button" {...stylex.props(styles.primary)} onClick={() => playNow(next.id)}><Icon icon={SkipForwardIcon} size="sm" />It started</button> : null}
              </div>

              <button type="button" aria-expanded={showPlayed} {...stylex.props(styles.played)} onClick={() => setShowPlayed(!showPlayed)}>
                {showPlayed ? 'Hide' : 'Show'} the {now} {now === 1 ? 'song' : 'songs'} you’ve heard
              </button>
              <ol {...stylex.props(styles.list)}>
                {songs.map((s, i) => {
                  if (i < now && !showPlayed) return null;
                  if (i === now && !showPlayed) return null;
                  const done = i < now;
                  return (
                    <li key={s.id}>
                      {i === ENCORE_AT ? <p {...stylex.props(styles.encore)}>If they come back<span {...stylex.props(styles.quiet)}>about {clock(starts[i])}</span></p> : null}
                      <div {...stylex.props(styles.row, i === now && styles.rowNow)}>
                        <span {...stylex.props(styles.time)}>{clock(starts[i])}</span>
                        <button type="button" disabled={i <= now} aria-label={i > now ? \`They’re playing \${s.name}\` : s.name} {...stylex.props(styles.rowMain, done && styles.rowDone)} onClick={() => setJump(jump === s.id ? null : s.id)}>
                          <span {...stylex.props(styles.rowName)}>{s.name}</span>
                          {s.early ? <span {...stylex.props(styles.early)}>earlier than we guessed</span> : null}
                          {s.id === after && !meetPassed ? <span {...stylex.props(styles.flag)}><Icon icon={FlagIcon} size="xsm" />Then meet at {place.name.toLowerCase()}</span> : null}
                        </button>
                        <span {...stylex.props(styles.long)}>{length(s.long)}</span>
                        <button type="button" aria-pressed={loved.includes(s.id)} aria-label={\`Love \${s.name}\`} {...stylex.props(styles.rowLove, loved.includes(s.id) && styles.rowLoveOn)} onClick={() => love(s.id)}><Icon icon={HeartIcon} size="sm" fill={loved.includes(s.id) ? 'currentColor' : 'none'} /></button>
                      </div>
                      {jump === s.id && i > now ? (
                        <div {...stylex.props(styles.jump)}>
                          <button type="button" {...stylex.props(styles.secondary)} onClick={() => playNow(s.id)}>They’re playing this now</button>
                          <button type="button" {...stylex.props(styles.secondary)} onClick={() => { setAfter(s.id); setJump(null); }}>Meet after this</button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </>
          ) : null}

          {tab === 'meet' ? (
            <>
              <div {...stylex.props(styles.meetHead)}>
                <div>
                  <h2 {...stylex.props(styles.h2)}>{place.name}</h2>
                  <p {...stylex.props(styles.quiet)}>{meetPassed ? 'Now' : \`After “\${after}”, about \${clock(starts[meetIndex] + songs[meetIndex].long)}\`}</p>
                </div>
                <button type="button" {...stylex.props(styles.primary)} onClick={() => setTold(\`Told everyone: \${place.name.toLowerCase()}\`)}>Tell them</button>
              </div>
              <Floor spot={spot} onSpot={setSpot} />
              <button type="button" {...stylex.props(styles.pickPlace)} onClick={() => setChoosing(true)}>Pick a place from a list<Icon icon={ChevronRightIcon} size="sm" /></button>
              <ul {...stylex.props(styles.list)}>
                {[...FRIENDS].sort((a, b) => walk(a.at, place.at) - walk(b.at, place.at)).map(f => {
                  const min = walk(f.at, place.at);
                  return (
                    <li key={f.id} {...stylex.props(styles.friend)}>
                      <span {...stylex.props(styles.face)} style={{backgroundColor: f.color}} aria-hidden="true">{f.name[0]}</span>
                      <span {...stylex.props(styles.nextText)}><span {...stylex.props(styles.rowName)}>{f.name}</span><span {...stylex.props(styles.quiet)}>{f.doing}</span></span>
                      <span {...stylex.props(styles.away)}>{min === 0 ? 'Right there' : \`\${min} min\`}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {tab === 'night' ? (
            <>
              <div {...stylex.props(styles.train)}>
                <p {...stylex.props(styles.trainBig, spare < 5 ? styles.tight : styles.good)}>{spare >= 5 ? 'You can stay for the encore' : spare >= 0 ? 'It’ll be close' : 'You’d miss the train'}</p>
                <p {...stylex.props(styles.trainText)}>
                  They should finish at {clock(showEnds)}. It’s a 9 minute walk to the last Yellow Line at {clock(TRAIN)}{spare >= 0 ? \`, so you have \${spare} \${spare === 1 ? 'minute' : 'minutes'} to spare.\` : \`. Leave by \${clock(TRAIN - WALK_TO_TRAIN)}.\`}
                </p>
              </div>
              <ol {...stylex.props(styles.nightList)}>
                {[
                  {at: '7:00', name: 'Doors', done: true},
                  {at: '8:00', name: 'Marlowe & the Tides', done: true},
                  {at: clock(START), name: 'Velvet Static', done: true},
                  {at: clock(setEnds), name: 'Set ends, about four minutes of clapping', done: now >= ENCORE_AT},
                  {at: clock(showEnds), name: 'House lights', done: false},
                  {at: clock(TRAIN - WALK_TO_TRAIN), name: 'Leave for the train by now', done: false},
                  {at: clock(TRAIN), name: 'Last Yellow Line, Overlook Park', done: false},
                ].map(n => (
                  <li key={n.name} {...stylex.props(styles.night, n.done && styles.rowDone)}>
                    <span {...stylex.props(styles.nightTime)}>{n.at}</span>
                    <span {...stylex.props(styles.nightDot, n.done && styles.nightDotDone)} aria-hidden="true" />
                    <span {...stylex.props(styles.nightName)}>{n.name}</span>
                  </li>
                ))}
              </ol>
              <div {...stylex.props(styles.lovedBlock)}>
                <h2 {...stylex.props(styles.h2)}>{loved.length === 0 ? 'Songs you love will collect here' : 'For the walk home'}</h2>
                {songs.filter(s => loved.includes(s.id)).map(s => <p key={s.id} {...stylex.props(styles.lovedSong)}><span>{s.name}</span><span {...stylex.props(styles.long)}>{length(s.long)}</span></p>)}
              </div>
            </>
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>{told ? <span {...stylex.props(styles.toast)}>{told}</span> : null}</div>

        <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
          {([['set', 'Set list', ListMusicIcon], ['meet', 'Meet up', MapPinIcon], ['night', 'Tonight', MoonIcon]] as [Tab, string, typeof MoonIcon][]).map(([id, name, icon]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} {...stylex.props(styles.tab, tab === id && styles.tabOn)} onClick={() => setTab(id)}><Icon icon={icon} size="lg" />{name}</button>
          ))}
        </nav>
      </main>

      <BottomSheet label="Where to meet" isOpen={choosing} onOpenChange={setChoosing}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>Where to meet</Heading>
          {SPOTS.map(s => (
            <button key={s.id} type="button" aria-pressed={s.id === spot} {...stylex.props(styles.place, s.id === spot && styles.placeOn)} onClick={() => { setSpot(s.id); setChoosing(false); }}>
              <span {...stylex.props(styles.nextText)}><span {...stylex.props(styles.rowName)}>{s.name}</span><span {...stylex.props(styles.quiet)}>{s.note}</span></span>
              <span {...stylex.props(styles.away)}>{Math.max(...FRIENDS.map(f => walk(f.at, s.at)))} min at most</span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

/** What the lighting desk does from one song to the next. */
const GELS = ['#FF9A3C', '#FF5A4F', '#FFC45A', '#F0568C'];

/** The band from the floor. Each song swings the light and changes its gel. */
function Stage({beat, isSmall}: {beat: number; isSmall: boolean}) {
  return (
    <div aria-hidden="true" {...stylex.props(styles.stage, isSmall && styles.stageSmall)}>
      <img src={photo('catalog/media-concert-stage.webp')} alt="" draggable={false} {...stylex.props(styles.stagePhoto)} />
      <span {...stylex.props(styles.gel)} style={{backgroundColor: GELS[beat % GELS.length]}} />
      <span {...stylex.props(styles.beam)} style={{transform: \`translateX(\${((beat * 5) % 7) * 11 - 33}%)\`}} />
      <span {...stylex.props(styles.shade)} />
      <span {...stylex.props(styles.shadeSmall, isSmall && styles.shadeOn)} />
    </div>
  );
}

function Floor({spot, onSpot}: {spot: Spot; onSpot: (s: Spot) => void}) {
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<[number, number] | null>(null);
  const place = SPOTS.find(s => s.id === spot) ?? SPOTS[0];
  const pin = drag ?? place.at;
  const nearest = (p: [number, number]) => SPOTS.reduce((a, b) => (Math.hypot(a.at[0] - p[0], a.at[1] - p[1]) <= Math.hypot(b.at[0] - p[0], b.at[1] - p[1]) ? a : b));
  const read = (e: PointerEvent): [number, number] => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return place.at;
    return [Math.max(16, Math.min(342, ((e.clientX - r.left) / r.width) * 358)), Math.max(30, Math.min(262, ((e.clientY - r.top) / r.height) * 276))];
  };
  const near = nearest(pin);
  return (
    <svg ref={svg} viewBox="0 0 358 276" {...stylex.props(styles.floor)} aria-label="Floor plan" role="group">
      <path d="M8 22a14 14 0 0 1 14-14H336a14 14 0 0 1 14 14V254a14 14 0 0 1-14 14H214M144 268H22A14 14 0 0 1 8 254z" fill="var(--room)" stroke="var(--wall)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M94 8H264L246 58Q179 74 112 58z" fill="#1D110A" /><path d="M120 50Q179 66 238 50" stroke="#F08A3C" strokeWidth="3" fill="none" /><text x="179" y="36" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">Stage</text>
      <path d="M108 78Q179 96 250 78L262 146Q179 172 96 146z" fill="var(--hot-tint)" /><text x="196" y="140" textAnchor="middle" fontSize="13" fill="var(--color-text-secondary)">Pit</text>
      <rect x="322" y="92" width="26" height="74" fill="var(--wall)" /><rect x="10" y="176" width="24" height="56" fill="var(--wall)" />
      <rect x="156" y="184" width="46" height="22" rx="4" fill="var(--floor)" stroke="var(--wall)" strokeWidth="1.500" /><text x="179" y="222" textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">Sound desk</text>
      <path d="M326 196h22M326 204h22M326 212h22M326 220h22M326 228h22" stroke="var(--wall)" strokeWidth="3" />
      {SPOTS.map(s => (
        <g key={s.id}>
          <circle cx={s.at[0]} cy={s.at[1]} r={near.id === s.id ? 13 : 6} fill={near.id === s.id ? 'var(--hot-tint)' : 'var(--wall)'} stroke={near.id === s.id ? 'var(--hot)' : 'none'} strokeWidth="2" />
          <text x={s.at[0]} y={s.at[1] + (s.id === 'gate' ? -14 : 28)} textAnchor="middle" fontSize="13" fontWeight={near.id === s.id ? 700 : 500} fill={near.id === s.id ? 'var(--hot)' : 'var(--color-text-secondary)'} {...stylex.props(styles.spotName)}>{s.name}</text>
        </g>
      ))}
      {FRIENDS.map(f => <g key={f.id}><path d={\`M\${f.at[0]} \${f.at[1]}L\${near.at[0]} \${near.at[1]}\`} stroke={f.color} strokeWidth="1.500" strokeDasharray="2 5" strokeLinecap="round" /><circle cx={f.at[0]} cy={f.at[1]} r="11" fill={f.color} stroke="#fff" strokeWidth="2" /><text x={f.at[0]} y={f.at[1] + 4.500} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{f.name[0]}</text></g>)}
      <g
        role="slider"
        tabIndex={0}
        aria-label="Meeting place"
        aria-valuemin={1}
        aria-valuemax={SPOTS.length}
        aria-valuenow={SPOTS.findIndex(s => s.id === spot) + 1}
        aria-valuetext={place.name}
        style={{transform: \`translate(\${pin[0]}px, \${pin[1]}px)\`}}
        {...stylex.props(styles.pin, drag !== null && styles.pinDrag)}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(read(e)); }}
        onPointerMove={e => { if (drag) setDrag(read(e)); }}
        onPointerUp={() => { if (drag) onSpot(nearest(drag).id); setDrag(null); }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={e => {
          const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (step === 0) return;
          e.preventDefault();
          const i = SPOTS.findIndex(s => s.id === spot);
          onSpot(SPOTS[(i + step + SPOTS.length) % SPOTS.length].id);
        }}>
        <circle cy="-16" r="24" fill="transparent" />
        <path d="M0 2C-13 -13 -17 -20 -17 -28a17 17 0 0 1 34 0c0 8-4 15-17 30z" fill="var(--hot)" stroke="#fff" strokeWidth="2.500" /><path d="M-5 -20v-16l12 4.500-12 4.500" fill="none" stroke="var(--hot-on)" strokeWidth="2.600" strokeLinejoin="round" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const calm = '@media (prefers-reduced-motion: reduce)';
const pulse = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.45}, '100%': {opacity: 1}});
const swap = stylex.keyframes({from: {opacity: 0, transform: 'translateY(14px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  poster: {position: 'relative', flexShrink: 0, height: '330px', overflow: 'hidden', backgroundColor: '#120A05', transitionProperty: 'height', transitionDuration: {default: '320ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  posterSmall: {height: '148px'},
  stage: {position: 'absolute', top: 0, left: 0, width: '100%', height: '330px', transitionProperty: 'transform', transitionDuration: {default: '320ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  stageSmall: {transform: 'translateY(-96px)'},
  stagePhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '56% 50%'},
  gel: {position: 'absolute', inset: 0, opacity: 0.42, mixBlendMode: 'soft-light', transitionProperty: 'background-color', transitionDuration: {default: '900ms', [calm]: '1ms'}},
  beam: {position: 'absolute', insetBlock: 0, insetInline: '-20%', backgroundImage: 'radial-gradient(38% 60% at 50% 18%, rgba(255, 190, 110, .42), rgba(255, 170, 80, 0))', mixBlendMode: 'screen', transitionProperty: 'transform', transitionDuration: {default: '900ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)'},
  shade: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(180deg, rgba(14, 7, 3, .78) 0%, rgba(14, 7, 3, .5) 16%, rgba(14, 7, 3, 0) 32%, rgba(14, 7, 3, 0) 38%, rgba(14, 7, 3, .66) 56%, rgba(14, 7, 3, .82) 74%, rgba(14, 7, 3, .94) 100%)'},
  shadeSmall: {position: 'absolute', inset: 0, opacity: 0, backgroundImage: 'linear-gradient(90deg, rgba(14, 7, 3, .82) 20%, rgba(14, 7, 3, .72) 60%, rgba(14, 7, 3, .5))', transitionProperty: 'opacity', transitionDuration: '300ms'},
  shadeOn: {opacity: 1},
  posterText: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', paddingInline: '16px', paddingTop: '14px', paddingBottom: '14px'},
  band: {display: 'flex', flexDirection: 'column', margin: 0, color: '#fff', fontSize: '17px', lineHeight: '22px', fontWeight: 700},
  venue: {fontSize: '14px', lineHeight: '19px', fontWeight: 500},
  playing: {display: 'flex', alignItems: 'flex-end', gap: '8px', marginTop: 'auto'},
  playingText: {flex: 1, minWidth: 0},
  song: {margin: 0, color: '#fff', fontSize: '42px', lineHeight: '44px', fontWeight: 800, letterSpacing: '-0.035em', textWrap: 'balance', animationName: {default: swap, [calm]: 'none'}, animationDuration: '360ms'},
  songSmall: {fontSize: '24px', lineHeight: '30px', letterSpacing: '-0.02em'},
  nth: {margin: 0, paddingTop: '2px', color: '#FFDDBF', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  love: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'rgba(58, 32, 18, .88)', color: '#fff', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid #fff'}, outlineOffset: '2px'},
  strip: {display: 'flex', gap: '3px', paddingTop: '12px'},
  block: {flexBasis: 0, height: '10px', borderRadius: '3px', backgroundColor: 'rgba(255,255,255,.28)'},
  blockDone: {backgroundColor: '#FFE3CC'},
  blockNow: {backgroundColor: '#FF8A3D', animationName: {default: pulse, [calm]: 'none'}, animationDuration: '1.400s', animationIterationCount: 'infinite'},
  blockEncore: {marginInlineStart: '8px'},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', paddingBottom: '20px'},
  nextRow: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '76px', paddingInline: '16px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  nextText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  nextName: {fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  quiet: {margin: 0, fontSize: '14px', lineHeight: '20px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  primary: {display: 'inline-flex', alignItems: 'center', gap: '8px', height: '48px', paddingInline: '20px', flexShrink: 0, borderWidth: 0, borderRadius: '24px', backgroundColor: 'var(--hot)', color: 'var(--hot-on)', fontSize: '16px', fontWeight: 700, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(.96)'}, ...focus},
  played: {height: '48px', marginInline: '6px', paddingInline: '10px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '15px', fontWeight: 550, cursor: 'pointer', ...focus},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  row: {display: 'flex', alignItems: 'center', minHeight: '54px', paddingInline: '16px 6px'},
  rowNow: {backgroundColor: 'var(--hot-tint)'},
  time: {width: '50px', flexShrink: 0, fontSize: '15px', color: 'var(--color-text-secondary)'},
  rowMain: {display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, minWidth: 0, minHeight: '54px', padding: 0, borderWidth: 0, borderRadius: '8px', backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: {default: 'pointer', ':disabled': 'default'}, ...focus},
  rowDone: {opacity: 0.62},
  rowName: {fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  early: {fontSize: '13px', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  flag: {display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '14px', lineHeight: '19px', fontWeight: 600, color: 'var(--hot)'},
  long: {fontSize: '15px', color: 'var(--color-text-secondary)'},
  rowLove: {display: 'grid', placeItems: 'center', width: '46px', height: '46px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer', ...focus},
  rowLoveOn: {color: 'var(--hot)'},
  jump: {display: 'flex', flexWrap: 'wrap', gap: '8px', paddingInline: '16px', paddingBottom: '12px'},
  secondary: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '15px', fontWeight: 650, cursor: 'pointer', ...focus},
  encore: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', margin: 0, marginTop: '8px', paddingInline: '16px', paddingTop: '16px', paddingBottom: '6px', fontSize: '17px', fontWeight: 700, borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  meetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingInline: '16px', paddingBlock: '14px'},
  h2: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  floor: {display: 'block', width: 'calc(100% - 24px)', marginInline: '12px', userSelect: 'none', overflow: 'visible'},
  spotName: {paintOrder: 'stroke', stroke: 'var(--room)', strokeWidth: '4px', strokeLinejoin: 'round'},
  pin: {cursor: 'grab', touchAction: 'none', transitionProperty: 'transform', transitionDuration: {default: '260ms', [calm]: '1ms'}, transitionTimingFunction: 'cubic-bezier(.3,1.500,.5,1)', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'},
  pinDrag: {transitionDuration: '0ms', cursor: 'grabbing'},
  pickPlace: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: '52px', paddingInline: '16px', borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  friend: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '64px', paddingInline: '16px'},
  face: {display: 'grid', placeItems: 'center', width: '42px', height: '42px', borderRadius: '50%', color: '#fff', fontSize: '17px', fontWeight: 700},
  away: {fontSize: '15px', fontWeight: 600},
  train: {paddingInline: '16px', paddingTop: '18px', paddingBottom: '18px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  trainBig: {margin: 0, fontSize: '24px', lineHeight: '30px', fontWeight: 750, letterSpacing: '-0.02em'},
  good: {color: 'var(--good)'},
  tight: {color: 'var(--tight)'},
  trainText: {margin: 0, paddingTop: '6px', fontSize: '16px', lineHeight: '23px'},
  nightList: {margin: 0, padding: 0, paddingInline: '16px', paddingTop: '10px', listStyleType: 'none'},
  night: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '44px'},
  nightTime: {width: '46px', textAlign: 'end', fontSize: '16px', fontWeight: 600},
  nightDot: {width: '10px', height: '10px', boxSizing: 'border-box', borderRadius: '50%', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--hot)'},
  nightDotDone: {backgroundColor: 'var(--hot)'},
  nightName: {flex: 1, fontSize: '16px', lineHeight: '22px'},
  lovedBlock: {paddingInline: '16px', paddingTop: '20px'},
  lovedSong: {display: 'flex', justifyContent: 'space-between', margin: 0, paddingBlock: '10px', fontSize: '16px'},
  toastDock: {position: 'relative', height: 0, zIndex: 3, display: 'flex', justifyContent: 'center'},
  toast: {position: 'absolute', bottom: '12px', paddingBlock: '13px', paddingInline: '20px', borderRadius: '24px', whiteSpace: 'nowrap', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', fontSize: '15px', fontWeight: 600, boxShadow: 'var(--shadow-high)', animationName: swap, animationDuration: '220ms'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '66px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--hot)', fontWeight: 700},
  sheet: {display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '8px'},
  place: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '64px', paddingInline: '12px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', ...focus},
  placeOn: {backgroundColor: 'var(--hot-tint)', color: 'var(--hot)'},
});
`;export{e as default};