var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * FAQ & Contact Sections — the help page for Copperline, a home internet and
 * phone company that still answers with people.
 *
 * Frame: LayoutHeader (mark, phone number) | LayoutContent, one scrolling
 * page: a message form beside a telephone switchboard, the questions for the
 * desk you are connected to, three shops with a map, footer.
 *
 * The switchboard is the router. Words in your message pick a desk, and that
 * desk's cord lifts off the shelf and plugs in. You can also press a socket to
 * choose for yourself. The connected desk decides which questions are listed
 * first and who gets the message.
 *
 * Responsive contract:
 * - >=1000px: form 400px wide beside a three-by-two board.
 * - <1000px: the board moves under the form.
 * - <=640px: the board is two across and three down; the map sits under the
 *   shop list.
 *
 * Container policy: the board is the one large panel. Questions and shops are
 * rows.
 *
 * Fixture policy: fixed desks, waits, questions, and streets. The first
 * message is filled in so the board has something to connect. No clocks,
 * randomness, or network maps.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, PhoneIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type DeskId = 'speed' | 'bill' | 'moving' | 'outage' | 'order' | 'phone';

interface Desk {
  id: DeskId;
  name: string;
  person: string;
  wait: number;
  cord: string;
  words: string[];
}
const DESKS: Desk[] = [
  {id: 'speed', name: 'Slow internet', person: 'Rosa', wait: 4, cord: '#E3452F', words: ['slow', 'wifi', 'wi-fi', 'drops', 'drop', 'speed', 'buffer', 'router', 'laggy', 'evening']},
  {id: 'bill', name: 'Bills', person: 'Desmond', wait: 6, cord: '#F5B81E', words: ['bill', 'charge', 'charged', 'refund', 'pay', 'price', 'invoice', 'card', 'money', 'twice']},
  {id: 'moving', name: 'Moving home', person: 'Ilse', wait: 2, cord: '#2C5BE0', words: ['move', 'moving', 'house', 'address', 'apartment', 'new place', 'relocat']},
  {id: 'outage', name: 'Nothing works', person: 'Teo', wait: 1, cord: '#F07A24', words: ['outage', 'down', 'dead', 'no internet', 'nothing', 'red light', 'cut off', 'offline']},
  {id: 'order', name: 'New orders', person: 'Farah', wait: 3, cord: '#7D4AD1', words: ['order', 'join', 'sign up', 'install', 'new line', 'upgrade', 'fiber', 'plan']},
  {id: 'phone', name: 'Home phone', person: 'Walt', wait: 5, cord: '#12805C', words: ['phone', 'number', 'landline', 'voicemail', 'dial', 'ring', 'calls']},
];

const EXAMPLES = ['Why was I charged twice?', 'We’re moving in June', 'There’s a red light on the box'];

interface Question {
  id: string;
  desk: DeskId;
  q: string;
  a: string;
}
const QUESTIONS: Question[] = [
  {id: 'evening', desk: 'speed', q: 'Why is it slower in the evening?', a: 'Usually it is your Wi-Fi, not the line: everyone nearby is on at once. Open the router page and press Pick a quieter channel. It takes a minute and fixes most evenings.'},
  {id: 'where', desk: 'speed', q: 'Where should the router go?', a: 'Out in the open, about waist high, near the middle of your home. Inside a cabinet it loses roughly half its reach.'},
  {id: 'test', desk: 'speed', q: 'How do I know if it’s really slow?', a: 'Plug a laptop straight into the router and run the test on our site. If that number is under your plan, it is our problem and we will send someone for free.'},
  {id: 'first', desk: 'bill', q: 'Why is my first bill higher?', a: 'It covers the days left in the month you joined plus the whole month ahead. The second one is the normal price.'},
  {id: 'date', desk: 'bill', q: 'Can I pay on a different day?', a: 'Yes. Pick any day from the 1st to the 28th in your account. It changes from the next bill.'},
  {id: 'take', desk: 'moving', q: 'Can I take my plan with me?', a: 'Yes, if we have a line at the new address, and moving it is free. Tell us two weeks ahead and it will be on when you arrive.'},
  {id: 'nowhere', desk: 'moving', q: 'What if you don’t reach my new home?', a: 'Then you can leave without a fee, whatever is left on your contract.'},
  {id: 'light', desk: 'outage', q: 'What does the red light mean?', a: 'The box cannot reach us. Unplug it, count to thirty, and plug it back in. If it is still red after five minutes, we already know and someone is on the way.'},
  {id: 'back', desk: 'outage', q: 'Do I get money back for an outage?', a: 'Yes, without asking. After two hours we take a full day off your next bill.'},
  {id: 'install', desk: 'order', q: 'Do I have to be home for the install?', a: 'Someone does, for about an hour. We send the name and a photo of the engineer the night before.'},
  {id: 'contract', desk: 'order', q: 'Is there a contract?', a: 'You choose: twelve months for a lower price, or month to month for $6 more.'},
  {id: 'keep', desk: 'phone', q: 'Can I keep my number?', a: 'Yes. Do not cancel with your old company first, or the number is lost. We move it for you in two working days.'},
];

const SHOPS = [
  {id: 'market', name: 'Market Street', address: '118 Market Street', hours: '9 to 6, closed Sunday', note: 'Router swaps while you wait', x: 214, y: 122},
  {id: 'quay', name: 'South Quay', address: '4 Quay Road', hours: '8 to 8, every day', note: 'Late opening, and parking', x: 432, y: 268},
  {id: 'mill', name: 'Old Mill', address: 'Unit 2, Mill Yard', hours: '10 to 4, weekdays', note: 'Repairs and home phones', x: 92, y: 304},
];

/** The desk whose words appear most often. Longer words count for more. */
function route(message: string): DeskId | null {
  const text = message.toLowerCase();
  let best: DeskId | null = null;
  let top = 0;
  for (const desk of DESKS) {
    const score = desk.words.reduce((sum, word) => sum + (text.includes(word) ? word.length : 0), 0);
    if (score > top) {
      top = score;
      best = desk.id;
    }
  }
  return best;
}

// ============= STYLES =============

const theme = {
  '--color-background-body': 'light-dark(#FFFFFF, #0C1512)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0C1512)',
  '--color-background-popover': 'light-dark(#FFFFFF, #14211C)',
  '--color-accent': 'light-dark(#10231C, #D3F0E1)',
  '--color-text-accent': 'light-dark(#10231C, #D3F0E1)',
  '--color-on-accent': 'light-dark(#FFFFFF, #10231C)',
  '--color-text-primary': 'light-dark(#10231C, #ECF4F0)',
  '--color-text-secondary': 'light-dark(#51655C, #A0B4AA)',
  '--cl-board': 'light-dark(#BFE3D2, #1C352B)',
  '--cl-shelf': 'light-dark(#97CBB4, #28493C)',
  '--cl-edge': 'light-dark(#7DB79D, #345B4B)',
  '--cl-socket': 'light-dark(#10231C, #07100D)',
  '--cl-ring': 'light-dark(#F7FBF9, #C5D8CE)',
  '--cl-water': 'light-dark(#BCD9F5, #17324A)',
  '--cl-land': 'light-dark(#EEF3EF, #15231D)',
  '--cl-road': 'light-dark(#FFFFFF, #2A4036)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const glow = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.35}, '100%': {opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {boxSizing: 'border-box', width: '100%', maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  header: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 20, fontWeight: 760, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},

  // ---- switchboard ----
  top: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 32, paddingBlockStart: {default: 40, [PHONE]: 16}},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 62, [PHONE]: 44}, lineHeight: {default: '66px', [PHONE]: '48px'}, fontWeight: 790, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: 14, marginBlockEnd: 20, fontSize: 18, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  form: {display: 'grid', gap: 12},
  examples: {display: 'flex', flexWrap: 'wrap', gap: 6},
  tall: {height: 46, paddingInline: 20, fontSize: 16},
  send: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12},
  quiet: {color: 'var(--color-text-secondary)'},
  sentTitle: {margin: 0, marginBlockStart: 28, color: 'inherit', fontSize: 28, lineHeight: '32px', fontWeight: 740, letterSpacing: '-0.032em', textWrap: 'balance'},
  slip: {margin: 0, marginBlock: 16, paddingInlineStart: 16, borderInlineStartWidth: 4, borderInlineStartStyle: 'solid', fontSize: 18, lineHeight: '27px', overflowWrap: 'anywhere'},

  board: {position: 'relative', overflow: 'hidden', height: {default: 668, [PHONE]: 612}, borderRadius: 28, backgroundColor: 'var(--cl-board)'},
  boardSvg: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', pointerEvents: 'none'},
  desk: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    boxSizing: 'border-box',
    paddingBlockStart: 14,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'center',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: -3,
  },
  deskName: {fontSize: {default: 20, [PHONE]: 17}, lineHeight: {default: '25px', [PHONE]: '22px'}, fontWeight: 720, letterSpacing: '-0.025em'},
  deskWho: {fontSize: {default: 16, [PHONE]: 14}, lineHeight: {default: '22px', [PHONE]: '18px'}, opacity: 0.78, fontVariantNumeric: 'tabular-nums'},
  lamp: {animationName: {default: glow, [REDUCED]: 'none'}, animationDuration: '1.6s', animationIterationCount: 'infinite'},

  // ---- questions ----
  section: {paddingBlockStart: {default: 96, [PHONE]: 64}},
  ask: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, alignItems: 'start'},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 46, [PHONE]: 34}, lineHeight: {default: '48px', [PHONE]: '37px'}, fontWeight: 770, letterSpacing: '-0.043em', textWrap: 'balance'},
  search: {marginBlockStart: 20},
  desks: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 14},
  q: {display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 6, fontSize: 18, lineHeight: '25px', fontWeight: 650, letterSpacing: '-0.012em', textAlign: 'start'},
  tip: (color: string) => ({flexShrink: 0, width: 10, height: 10, borderRadius: '50%', backgroundColor: color}),
  a: {margin: 0, maxWidth: 620, paddingInlineStart: 22, fontSize: 17, lineHeight: '27px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  helped: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, minHeight: 40, paddingBlockStart: 8, paddingBlockEnd: 14, paddingInlineStart: 10},
  helpedText: {paddingInlineStart: 12},

  // ---- shops ----
  shops: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, marginBlockStart: 28},
  shopList: {margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 4, alignContent: 'start', marginInline: {default: -16, [PHONE]: 0}},
  shop: {
    display: 'block',
    width: '100%',
    paddingBlock: 14,
    paddingInline: 16,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  shopOn: {backgroundColor: {default: 'var(--cl-board)', ':hover': 'var(--cl-board)'}},
  shopName: {display: 'block', fontSize: 20, lineHeight: '26px', fontWeight: 720, letterSpacing: '-0.025em'},
  shopLine: {display: 'block', opacity: 0.8},
  map: {display: 'block', width: '100%', height: {default: 380, [PHONE]: 260}, borderRadius: 24},
  pin: {cursor: 'pointer'},
  pinShape: {transitionProperty: 'transform', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)'},
  mapText: {fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: 14, fontWeight: 600},

  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBlockStart: {default: 96, [PHONE]: 64}, paddingBlock: 28, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},
});

// ============= SWITCHBOARD =============

function CopperlineMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <circle cx="14" cy="14" r="12.500" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="14" cy="14" r="5" fill="#E3452F" />
      <path d="M14 14Q14 25 25 25" fill="none" stroke="#E3452F" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Eases a number toward a target. Snaps when motion is reduced. */
function useEased(target: number): number {
  const [value, setValue] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      now.current = target;
      setValue(target);
      return;
    }
    let frame = 0;
    const step = () => {
      now.current += (target - now.current) * 0.13;
      if (Math.abs(target - now.current) < 0.002) now.current = target;
      setValue(now.current);
      if (now.current !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

interface CordProps {
  desk: Desk;
  isIn: boolean;
  rest: {x: number; y: number};
  socket: {x: number; y: number};
  size: number;
}

/** One cord: a plug that stands on the shelf until its desk is needed. */
function Cord({desk, isIn, rest, socket, size}: CordProps) {
  const t = useEased(isIn ? 1 : 0);
  const long = 50 * size;
  const topX = rest.x + (socket.x - rest.x) * t;
  const topY = rest.y - long - 20 * size + (socket.y - 4 - (rest.y - long - 20 * size)) * t - Math.sin(t * Math.PI) * 26;
  const tailY = topY + long + 20 * size;
  const reach = Math.max(0, rest.y - tailY);
  // Swing into the lane quickly, so the cord clears the names in the row below.
  const swing = Math.min(reach * 0.5, 62 * size);
  const cord = \`M\${topX} \${tailY - 4}C\${topX} \${tailY + swing * 0.75} \${rest.x} \${tailY - swing * 0.1} \${rest.x} \${tailY + swing}V\${rest.y + 2}\`;
  return (
    <g>
      {t > 0.01 && (
        <>
          <path d={cord} fill="none" stroke="#000000" strokeOpacity={0.14} strokeWidth={11 * size} transform="translate(5 7)" />
          <path d={cord} fill="none" stroke={desk.cord} strokeWidth={10 * size} />
          <path d={cord} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={2.500 * size} strokeDasharray={\`\${3 * size} \${6 * size}\`} />
        </>
      )}
      <g transform={\`translate(\${topX} \${topY}) scale(\${size})\`}>
        <g opacity={1 - t}>
          <path d="M-4 0Q-4 -5 0 -5Q4 -5 4 0V20H-4Z" fill="#E9C46A" />
          <rect x={-4} y={7} width={8} height={3} fill="#8A6A1C" />
        </g>
        <path d="M-7 16H7V23H-7Z" fill="#E9C46A" />
        <path d="M-11 22H11L9 66Q9 70 5 70H-5Q-9 70 -9 66Z" fill={desk.cord} />
        <path d="M-10.500 30H10.500M-10.200 37H10.200" stroke="#000000" strokeOpacity={0.24} strokeWidth={3} />
      </g>
    </g>
  );
}

function Switchboard({active, isSent, onPick}: {active: DeskId | null; isSent: boolean; onPick: (id: DeskId) => void}) {
  const ref = useRef<HTMLDivElement>(null);
  const [{w, h}, setSize] = useState({w: 792, h: 636});
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    setSize({w: node.clientWidth, h: node.clientHeight});
    const watch = new ResizeObserver(([entry]) => setSize({w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height)}));
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const isNarrow = w < 560;
  const columns = isNarrow ? 2 : 3;
  const rows = DESKS.length / columns;
  const shelf = h - (isNarrow ? 40 : 56);
  const pad = isNarrow ? 8 : 20;
  const cellW = (w - pad * 2) / columns;
  const cellH = isNarrow ? 156 : 236;
  const socketDown = isNarrow ? 80 : 112;
  const size = isNarrow ? 0.66 : 1.2;
  const r = isNarrow ? 26 : 40;
  const spots = DESKS.map((desk, i) => {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const left = pad + column * cellW;
    const top = pad + row * cellH;
    const isLast = row === rows - 1;
    // Cords from the upper rows come down in the gap between two columns.
    const lane = isLast ? 0.5 : isNarrow ? 0.94 - row * 0.12 : 0.92;
    return {desk, left, top, socket: {x: left + cellW / 2, y: top + socketDown}, rest: {x: left + cellW * lane, y: shelf}};
  });
  return (
    <div ref={ref} role="group" aria-label="Desks" {...stylex.props(s.board)}>
      <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden {...stylex.props(s.boardSvg)}>
        {[[18, 18], [w - 18, 18]].map(([x, y]) => (
          <g key={x} transform={\`translate(\${x} \${y})\`}>
            <circle r={5} fill="var(--cl-edge)" />
            <path d="M-3 -3L3 3" stroke="var(--cl-board)" strokeWidth={1.800} />
          </g>
        ))}
      </svg>
      {spots.map(({desk, left, top}) => {
        const isOn = active === desk.id;
        return (
          <button key={desk.id} type="button" aria-pressed={isOn} onClick={() => onPick(desk.id)} style={{left, top, width: cellW, height: cellH - 8}} {...stylex.props(s.desk)}>
            <span {...stylex.props(s.deskName)}>{desk.name}</span>
            <span {...stylex.props(s.deskWho)}>
              {desk.person}, {desk.wait} min
            </span>
          </button>
        );
      })}
      <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden {...stylex.props(s.boardSvg)}>
        {spots.map(({desk, socket}) => {
          const isOn = active === desk.id;
          return (
            <g key={desk.id} transform={\`translate(\${socket.x} \${socket.y})\`}>
              <circle r={r} fill="var(--cl-edge)" cy={3} />
              <circle r={r} fill={desk.cord} />
              <circle r={r * 0.8} fill="var(--cl-ring)" />
              <circle r={r * 0.54} fill="var(--cl-socket)" />
              <g transform={\`translate(\${r * 1.6} 0)\`}>
                <circle r={r * 0.25} fill="var(--cl-edge)" />
                {isOn && <circle r={r * 0.25} fill={desk.cord} {...stylex.props(isSent && s.lamp)} />}
              </g>
            </g>
          );
        })}
        <rect y={shelf - 6} width={w} height={h} fill="var(--cl-shelf)" />
        <rect y={shelf - 6} width={w} height={6} fill="var(--cl-edge)" />
        {spots.map(({desk, rest}) => (
          <ellipse key={desk.id} cx={rest.x} cy={shelf + 10} rx={15 * size} ry={6 * size} fill="var(--cl-socket)" />
        ))}
        {spots.map(({desk, rest, socket}) => (
          <Cord key={desk.id} desk={desk} isIn={active === desk.id} rest={{x: rest.x, y: rest.y + 10}} socket={socket} size={size} />
        ))}
        <rect y={shelf + 18 * size} width={w} height={h} fill="var(--cl-shelf)" />
      </svg>
    </div>
  );
}

// ============= SHOPS =============

function ShopMap({picked, onPick}: {picked: string; onPick: (id: string) => void}) {
  return (
    <svg viewBox="0 0 620 380" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map of the three shops" {...stylex.props(s.map)}>
      <rect width="620" height="380" fill="var(--cl-land)" />
      <path d="M620 150Q520 170 500 250T360 340Q330 360 320 380H620Z" fill="var(--cl-water)" />
      <path d="M20 40H120V96H20ZM250 28H330V84H250ZM20 196H66V262H20Z" fill="var(--cl-board)" />
      <g fill="none" stroke="var(--cl-road)" strokeLinecap="round">
        <path d="M-10 150H300Q400 150 430 90L470 -10" strokeWidth="18" />
        <path d="M150 -10V400" strokeWidth="18" />
        <path d="M-10 330H240Q330 324 390 262T560 118L640 80" strokeWidth="14" />
        <path d="M356 -10V146M150 236H352L390 262M60 150V330M250 150V330" strokeWidth="9" />
      </g>
      <text x="168" y="172" {...stylex.props(s.mapText)}>
        Market Street
      </text>
      <text x="500" y="330" {...stylex.props(s.mapText)}>
        Harbor
      </text>
      <text x="166" y="316" {...stylex.props(s.mapText)}>
        Mill Yard
      </text>
      {SHOPS.map(shop => {
        const isOn = shop.id === picked;
        return (
          <g key={shop.id} transform={\`translate(\${shop.x} \${shop.y})\`} onClick={() => onPick(shop.id)} {...stylex.props(s.pin)}>
            <ellipse cy={2} rx={isOn ? 14 : 8} ry={isOn ? 5 : 3} fill="#000000" fillOpacity={0.2} />
            <g style={{transform: \`scale(\${isOn ? 1.35 : 0.8})\`}} {...stylex.props(s.pinShape)}>
              <path d="M0 0Q-20 -20 -20 -36A20 20 0 0 1 20 -36Q20 -20 0 0Z" fill={isOn ? '#E3452F' : 'var(--color-text-primary)'} />
              <circle cy={-36} r={8} fill={isOn ? '#FFFFFF' : 'var(--cl-land)'} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

// ============= PAGE =============

export default function MarketingFaqContact() {
  const [message, setMessage] = useState('The internet drops every evening around eight');
  const [picked, setPicked] = useState<DeskId | null>(null);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{message?: string; email?: string}>({});
  const [isSent, setSent] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string[]>(['evening']);
  const [helped, setHelped] = useState<string[]>([]);
  const [shop, setShop] = useState(SHOPS[0].id);
  const topRef = useRef<HTMLElement>(null);

  // A socket you press wins over what the words suggest, until you rewrite.
  const active = picked ?? route(message);
  const desk = DESKS.find(item => item.id === active) ?? null;
  const text = query.trim().toLowerCase();
  const list = text ? QUESTIONS.filter(item => \`\${item.q} \${item.a}\`.toLowerCase().includes(text)) : QUESTIONS.filter(item => !desk || item.desk === desk.id);

  const write = (value: string) => {
    setMessage(value);
    setPicked(null);
    setErrors({});
  };
  const choose = (id: DeskId) => {
    setPicked(id);
    setQuery('');
    setSent(false);
  };
  const send = () => {
    const next = {
      message: message.trim() === '' ? 'Tell us what’s going on' : undefined,
      email: email.trim() === '' ? 'Where should we reply?' : /^\\S+@\\S+\\.\\S+$/.test(email.trim()) ? undefined : 'That address is missing something',
    };
    setErrors(next);
    if (!next.message && !next.email) setSent(true);
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <CopperlineMark />
                Copperline
              </div>
              <Button variant="secondary" icon={<Icon icon={PhoneIcon} size="sm" color="inherit" />} label="555 0186" href="tel:5550186" />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={topRef} {...stylex.props(s.wrap, s.top)}>
                <div>
                  <h1 {...stylex.props(s.h1)}>We’ll put you through</h1>
                  {isSent && desk ? (
                    <div role="status">
                      <h2 {...stylex.props(s.sentTitle)}>{desk.person} has your message</h2>
                      <p style={{borderInlineStartColor: desk.cord}} {...stylex.props(s.slip)}>
                        {message}
                      </p>
                      <p {...stylex.props(s.lede)}>
                        You should hear back at {email.trim()} in about {desk.wait} {desk.wait === 1 ? 'minute' : 'minutes'}.
                      </p>
                      <Button
                        size="lg"
                        label="Write another"
                        onClick={() => {
                          setSent(false);
                          write('');
                        }}
                        xstyle={s.tall}
                      />
                    </div>
                  ) : (
                    <>
                      <p {...stylex.props(s.lede)}>Say what’s wrong in your own words. We’ll find the right desk while you type.</p>
                      <form
                        noValidate
                        onSubmit={event => {
                          event.preventDefault();
                          send();
                        }}
                        {...stylex.props(s.form)}>
                        <TextArea label="Your message" isLabelHidden placeholder="What’s going on?" rows={5} value={message} onChange={write} status={errors.message ? {type: 'error', message: errors.message} : undefined} controlStyle={{fontSize: 17, lineHeight: '25px'}} width="100%" />
                        <div {...stylex.props(s.examples)}>
                          {EXAMPLES.map(example => (
                            <Button key={example} size="sm" label={example} onClick={() => write(example)} />
                          ))}
                        </div>
                        <TextInput
                          type="email"
                          label="Your email"
                          isLabelHidden
                          placeholder="Your email"
                          value={email}
                          onChange={value => {
                            setEmail(value);
                            setErrors({...errors, email: undefined});
                          }}
                          status={errors.email ? {type: 'error', message: errors.email} : undefined}
                          controlStyle={{height: 46, fontSize: 17}}
                          width="100%"
                        />
                        <div {...stylex.props(s.send)}>
                          <Button type="submit" variant="primary" label={desk ? \`Send to \${desk.person}\` : 'Send'} xstyle={s.tall} />
                          <span role="status" {...stylex.props(s.quiet)}>
                            {desk ? \`Replies in about \${desk.wait} min\` : 'No desk yet. Pick one or keep typing.'}
                          </span>
                        </div>
                      </form>
                    </>
                  )}
                </div>
                <Switchboard active={active} isSent={isSent} onPick={choose} />
              </section>

              <section {...stylex.props(s.wrap, s.section, s.ask)}>
                <div>
                  <h2 aria-live="polite" {...stylex.props(s.h2)}>
                    {text ? \`\${list.length} \${list.length === 1 ? 'answer' : 'answers'}\` : desk ? \`\${desk.name}, answered\` : 'Everything people ask'}
                  </h2>
                  <div {...stylex.props(s.search)}>
                    <TextInput label="Search answers" isLabelHidden placeholder="Search every answer" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} controlStyle={{height: 44, fontSize: 16}} width="100%" />
                  </div>
                  <div {...stylex.props(s.desks)}>
                    {DESKS.map(item => {
                      const isOn = !text && active === item.id;
                      return <Button key={item.id} size="sm" variant={isOn ? 'primary' : 'secondary'} label={item.name} aria-pressed={isOn} onClick={() => choose(item.id)} />;
                    })}
                  </div>
                </div>
                <div>
                  <CollapsibleGroup type="multiple" value={open} onChange={value => setOpen(Array.isArray(value) ? value : [value])} hasDividers density="spacious">
                    {list.map(item => {
                      const cord = DESKS.find(other => other.id === item.desk)?.cord ?? '';
                      const isHelped = helped.includes(item.id);
                      return (
                        <Collapsible
                          key={item.id}
                          value={item.id}
                          trigger={
                            <span {...stylex.props(s.q)}>
                              <span {...stylex.props(s.tip(cord))} />
                              {item.q}
                            </span>
                          }>
                          <p {...stylex.props(s.a)}>{item.a}</p>
                          <div {...stylex.props(s.helped)}>
                            {isHelped ? (
                              <span role="status" {...stylex.props(s.helpedText)}>
                                Good. We’ll close the line.
                              </span>
                            ) : (
                              <>
                                <Button size="sm" variant="ghost" icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} label="That fixed it" onClick={() => setHelped([...helped, item.id])} />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  label="Still need help"
                                  onClick={() => {
                                    setMessage(\`I read “\${item.q}” and still need help.\`);
                                    choose(item.desk);
                                    topRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
                                  }}
                                />
                              </>
                            )}
                          </div>
                        </Collapsible>
                      );
                    })}
                  </CollapsibleGroup>
                  {list.length === 0 && (
                    <div {...stylex.props(s.send)}>
                      <span>No answer mentions “{query.trim()}”.</span>
                      <Button
                        label="Ask a person"
                        onClick={() => {
                          write(query.trim());
                          setQuery('');
                          setSent(false);
                          topRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
                        }}
                      />
                    </div>
                  )}
                </div>
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Or bring the box in</h2>
                <div {...stylex.props(s.shops)}>
                  <ul {...stylex.props(s.shopList)}>
                    {SHOPS.map(item => {
                      const isOn = item.id === shop;
                      return (
                        <li key={item.id}>
                          <button type="button" aria-pressed={isOn} onClick={() => setShop(item.id)} {...stylex.props(s.shop, isOn && s.shopOn)}>
                            <span {...stylex.props(s.shopName)}>{item.name}</span>
                            <span {...stylex.props(s.shopLine)}>{item.address}</span>
                            <span {...stylex.props(s.shopLine)}>{item.hours}</span>
                            {isOn && <span {...stylex.props(s.shopLine)}>{item.note}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <ShopMap picked={shop} onPick={setShop} />
                </div>
              </section>

              <footer {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.footer)}>
                  <span>Copperline Telephone and Internet</span>
                  <span>People answer from 7 in the morning to midnight.</span>
                </div>
              </footer>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};