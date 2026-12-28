var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Agency Portfolio Landing — the home page for Offcut, a studio of seven that
 * draws names, boxes, and signs.
 *
 * Frame: LayoutHeader (mark, links, start) | LayoutContent, one scrolling
 * page: an index of clients that repaints the page, the work, a brief you can
 * price, the people, footer.
 *
 * The first screen opens on the studio itself. Point at a client and the photograph,
 * the page, and the buttons all change to that client's work and colour. Words
 * stay on flat colour beside the photograph, never on top of it.
 *
 * Responsive contract:
 * - >=1000px: client index left, picture right, bleeding off the edge.
 * - 641-999px: picture above the index, work in two columns.
 * - <=640px: one column, links move to a menu, the brief stacks.
 *
 * Container policy: pictures carry their own colour and need no frame. The
 * price list is rows. The only panel is the case, which opens over the page.
 *
 * Fixture policy: fixed clients, prices, and openings. The rough edge on the
 * footer paper is seeded noise. No clocks or randomness; photographs are local.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

function catalog(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/catalog/\${name}.webp\`;
}
const STUDIO_PHOTO = catalog('life-studio-team');

type ClientId = 'norr' | 'halden' | 'field' | 'pine' | 'kiln';
type Kind = 'names' | 'boxes' | 'signs';
interface Client {
  id: ClientId;
  name: string;
  what: string;
  photo: string;
  alt: string;
  /** What to keep in view when the photograph is cropped. */
  focus: string;
  /** Where the second frame of the reel moves in. */
  close: string;
  kinds: Kind[];
  /** Page colour in light and dark. */
  day: string;
  dusk: string;
  ink: string;
  duskInk: string;
  /** Second paper, used behind the wordmark. */
  second: string;
  secondInk: string;
  word: string;
  asked: string;
  made: string;
  after: string;
}
const CLIENTS: Client[] = [
  {
    id: 'norr', name: 'Norr Chairs', what: 'Name, catalogue, and swing tags', kinds: ['names', 'boxes'],
    photo: catalog('ecom-chair-nordic'), alt: 'A low cream lounge chair with bent ash arms in a sunlit plaster room', focus: '46% 70%', close: '40% 74%',
    day: '#E6D3BA', dusk: '#4A3726', ink: '#2A1B0E', duskInk: '#F8EBDC', second: '#8A4626', secondInk: '#FFF3E6', word: 'norr',
    asked: 'One very good chair, sold under four different names in four different countries.',
    made: 'One name, short enough to brand into the underside of the seat. The swing tag is an offcut of the same ash, so every tag has its own grain.',
    after: 'People keep the tags. The second chair came out last autumn and sold on the name alone.',
  },
  {
    id: 'halden', name: 'Halden Audio', what: 'Boxes, dial marks, and a shop front', kinds: ['boxes', 'signs'],
    photo: catalog('life-hardware-speaker'), alt: 'A silver tabletop speaker with an oat wool front and a brass dial on an oak cabinet', focus: '46% 60%', close: '58% 74%',
    day: '#DCC78E', dusk: '#483C1C', ink: '#251C04', duskInk: '#FAF0D2', second: '#2C2E31', secondInk: '#F1DDA6', word: 'halden',
    asked: 'A speaker with one dial, in a box that needed nine icons to explain it.',
    made: 'We took the icons off. The dial has a single dot, the box has the same dot, and turning the lid opens it.',
    after: 'Support calls fell by half. The shop on Mill Street is just a wall with a very large dot.',
  },
  {
    id: 'field', name: 'Field & Hour', what: 'Name, dial, and a tin that lasts', kinds: ['names', 'boxes'],
    photo: catalog('ecom-fieldwatch'), alt: 'A steel field watch with an olive dial and a brown leather strap on dark stone', focus: '34% 50%', close: '32% 36%',
    day: '#4B5334', dusk: '#2D331F', ink: '#FFFFFF', duskInk: '#F3F4E6', second: '#D79A58', secondInk: '#261303', word: 'field',
    asked: 'A watch made to be read in the rain, with numbers nobody could read in the shop.',
    made: 'Twelve numerals drawn at the size they are worn, not on a screen. The tin fits a watch first and fishing hooks after.',
    after: 'The first run sold out in nine days. We see the tins in toolboxes.',
  },
  {
    id: 'pine', name: 'Tall Pine', what: 'Name, trail signs, and key tags', kinds: ['names', 'signs'],
    photo: catalog('life-cabin-retreat'), alt: 'A lit timber A-frame cabin beside a creek in a redwood forest at dusk', focus: '62% 50%', close: '60% 62%',
    day: '#1F4956', dusk: '#133039', ink: '#FFFFFF', duskInk: '#EAF6F8', second: '#F2A650', secondInk: '#2B1500', word: 'tall pine',
    asked: 'Six cabins, one dark road, and guests who kept arriving at the wrong one.',
    made: 'Signs you can read by headlight, cut from the trees that came down in the last storm. Each key tag is a slice of the same trunk.',
    after: 'Nobody has knocked on the wrong door since March. Two people have asked to buy the signs.',
  },
  {
    id: 'kiln', name: 'Kiln School', what: 'Clay boxes and signs for three rooms', kinds: ['boxes', 'signs'],
    photo: catalog('smb-portrait-editorial'), alt: 'A potter in a linen apron in a studio lined with shelves of clay pots', focus: '34% 40%', close: '80% 40%',
    day: '#E9B69C', dusk: '#6A2E1B', ink: '#35110A', duskInk: '#FFEAE0', second: '#A93820', secondInk: '#FFF1EA', word: 'kiln',
    asked: 'An evening pottery school with a two-year waiting list and no sign on the door.',
    made: 'Three pots that behave like letters. They spell the room, the level, and the shelf where your work is drying.',
    after: 'Lost pots are down to one a term. It is always the same pot.',
  },
];
const KINDS: {id: Kind | 'all'; label: string}[] = [
  {id: 'all', label: 'All work'},
  {id: 'names', label: 'Names'},
  {id: 'boxes', label: 'Boxes'},
  {id: 'signs', label: 'Signs'},
];

interface Part {
  id: string;
  name: string;
  note: string;
  weeks: number;
  price: number;
  paper: string;
  ink: string;
}
const PARTS: Part[] = [
  {id: 'name', name: 'A name', note: 'Forty options, one we would fight for', weeks: 2, price: 9_000, paper: '#F4583A', ink: '#FFFFFF'},
  {id: 'mark', name: 'A mark and its letters', note: 'Drawn by hand, then tidied', weeks: 5, price: 28_000, paper: '#2B62E3', ink: '#FFFFFF'},
  {id: 'boxes', name: 'Boxes and labels', note: 'Printed samples you can drop', weeks: 4, price: 22_000, paper: '#FFC93C', ink: '#2B1D00'},
  {id: 'signs', name: 'Signs', note: 'We come and stand across the road', weeks: 3, price: 16_000, paper: '#1E6B49', ink: '#FFFFFF'},
  {id: 'site', name: 'A website', note: 'Built by us, handed over with notes', weeks: 6, price: 38_000, paper: '#F2B9CB', ink: '#3A0C1E'},
];
const STARTS = [
  {id: 'mar', label: 'March', note: 'One place left'},
  {id: 'may', label: 'May', note: 'Two places left'},
  {id: 'jul', label: 'July', note: 'Open'},
];
const PEOPLE = [
  ['Ada Brandt', 'Draws letters'],
  ['Teo Marsh', 'Cuts paper'],
  ['Noor Haddad', 'Names things'],
  ['Wen Zhao', 'Builds websites'],
  ['Pilar Costa', 'Prints boxes'],
  ['Joss Adeyemi', 'Hangs signs'],
  ['Biscuit', 'Shreds the rest'],
];
const usd = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#16150F, #F4F2EA)',
  '--color-text-accent': 'light-dark(#16150F, #F4F2EA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16150F)',
  '--color-accent-muted': 'light-dark(rgba(22, 21, 15, 0.08), rgba(244, 242, 234, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #141411)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1C18)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1C18)',
  '--color-text-primary': 'light-dark(#16150F, #F4F2EA)',
  '--color-text-secondary': 'light-dark(#5C5A50, #ABA899)',
  '--color-neutral': 'light-dark(rgba(22, 21, 15, 0.09), rgba(244, 242, 234, 0.16))',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--color-border': 'light-dark(rgba(22, 21, 15, 0.16), rgba(244, 242, 234, 0.18))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const drop = stylex.keyframes({
  from: {transform: 'translateY(-60px) rotate(-7deg)', opacity: 0},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1376, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},

  // ---- header ----
  top: {backgroundColor: 'var(--of-page)', color: 'var(--of-ink)', borderBlockEndWidth: 0, transitionProperty: 'background-color, color', transitionDuration: '500ms'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1296, marginInline: 'auto', color: 'var(--of-ink)'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 21, fontWeight: 700, letterSpacing: '-0.04em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--of-page)', color: 'var(--of-ink)', transitionProperty: 'background-color, color', transitionDuration: '500ms'},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, minHeight: {default: 'min(830px, calc(100dvh - 68px))', [STACK]: 0}, alignItems: 'stretch', columnGap: 24},
  heroWords: {position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: {default: 40, [PHONE]: 26}, paddingBlockStart: {default: 40, [PHONE]: 14}, paddingBlockEnd: {default: 52, [PHONE]: 36}},
  intro: {margin: 0, color: 'inherit', fontSize: {default: 30, [PHONE]: 25}, lineHeight: {default: '37px', [PHONE]: '31px'}, fontWeight: 500, letterSpacing: '-0.025em', maxWidth: 480, textWrap: 'balance'},
  index: {margin: 0, padding: 0, listStyle: 'none', marginInlineStart: {default: -5, [PHONE]: -2}},
  entry: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 'clamp(60px, 6.1vw, 88px)', [STACK]: 68, [PHONE]: 45},
    lineHeight: {default: 1.02, [PHONE]: 1.08},
    fontWeight: 620,
    letterSpacing: '-0.06em',
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    opacity: 0.74,
    transitionProperty: 'opacity, transform',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--of-ink)',
    outlineOffset: 2,
  },
  entryRest: {opacity: 1},
  entryOn: {opacity: 1, transform: {default: 'translateX(18px)', [PHONE]: 'translateX(0)'}},
  what: {display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', minHeight: 40},
  whatText: {maxWidth: {default: 'none', '@media (min-width: 1000px) and (max-width: 1279px)': 150}, textWrap: 'balance'},
  // Leaves the wrap on purpose, so the photograph runs to the edge of the window.
  picture: {position: {default: 'absolute', [STACK]: 'relative'}, order: {default: 0, [STACK]: -1}, marginInline: {default: 0, [STACK]: -40, [PHONE]: -20}, insetBlock: 0, insetInlineEnd: 0, insetInlineStart: {default: '51%', [STACK]: 'auto'}, height: {default: 'auto', [STACK]: 440, [PHONE]: 268}, overflow: 'hidden', backgroundColor: '#2A251D'},
  shot: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover', opacity: 0, transform: {default: 'scale(1.04)', [REDUCED]: 'none'}, transitionProperty: 'opacity, transform', transitionDuration: {default: '560ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.25, 1)'},
  shotOn: {opacity: 1, transform: 'none'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 40}, lineHeight: {default: '60px', [PHONE]: '42px'}, fontWeight: 620, letterSpacing: '-0.055em', textWrap: 'balance'},
  sub: {margin: 0, color: 'var(--color-text-secondary)', maxWidth: 520, fontSize: 18, lineHeight: '27px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- work ----
  workHead: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', marginBlockEnd: {default: 40, [PHONE]: 28}},
  work: {display: 'grid', gridTemplateColumns: {default: 'repeat(12, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 20, rowGap: {default: 52, [PHONE]: 36}},
  half: {gridColumn: {default: 'span 6', [PHONE]: 'auto'}},
  wide: {gridColumn: {default: 'span 7', [STACK]: 'span 6', [PHONE]: 'auto'}},
  slim: {gridColumn: {default: 'span 5', [STACK]: 'span 6', [PHONE]: 'auto'}},
  third: {gridColumn: {default: 'span 4', [STACK]: 'span 6', [PHONE]: 'auto'}},
  tile: {display: 'block', width: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 4, outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 5},
  reel: {position: 'relative', overflow: 'hidden', height: {default: 'clamp(320px, 36vw, 520px)', [PHONE]: 320}, borderRadius: 4},
  reelLow: {height: {default: 'clamp(300px, 28vw, 400px)', [PHONE]: 320}},
  frame: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: 0, transitionProperty: 'opacity, transform', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}, transform: 'scale(1.05)'},
  frameOn: {opacity: 1, transform: 'scale(1)'},
  fill: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  word: {fontWeight: 720, letterSpacing: '-0.075em', lineHeight: 0.9, whiteSpace: 'nowrap', transform: 'translateY(-4%)'},
  tileText: {display: 'flex', justifyContent: 'space-between', gap: 16, marginBlockStart: 14},
  ticks: {display: 'flex', alignItems: 'center', gap: 5, height: 26},
  tick: {width: 14, height: 3, borderRadius: 2, backgroundColor: 'var(--color-border)', transitionProperty: 'background-color', transitionDuration: '200ms'},
  tickOn: {backgroundColor: 'var(--color-text-primary)'},

  // ---- brief ----
  brief: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 480px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 48, marginBlockStart: 36, alignItems: 'start'},
  part: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 16, minHeight: 74, paddingBlock: 10, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  partCost: {textAlign: 'end', lineHeight: '22px'},
  total: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', paddingBlockStart: 20, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)'},
  totalBig: {fontSize: {default: 64, [PHONE]: 48}, lineHeight: 1, fontWeight: 620, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  pile: {position: 'relative', height: 272, marginBlockEnd: 32},
  sheet: {position: 'absolute', insetInline: '7%', height: 76, display: 'flex', alignItems: 'center', paddingInline: 22, fontSize: 25, fontWeight: 640, letterSpacing: '-0.035em', borderRadius: 2, boxShadow: '0 1px 1px rgba(20,16,4,0.22), 0 7px 14px -5px rgba(20,16,4,0.3)', transitionProperty: 'inset-block-end, transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1.2, 0.3, 1)', animationName: {default: drop, [REDUCED]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(0.2, 1.2, 0.3, 1)'},
  blank: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--color-border)', borderRadius: 4, color: 'var(--color-text-secondary)', padding: 24},
  form: {display: 'grid', gap: 18},
  cta: {height: 48, paddingInline: 24, fontSize: 17},

  // ---- people ----
  people: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28},
  names: {margin: 0, padding: 0, listStyle: 'none'},
  person: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingBlock: 9, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  personName: {fontSize: {default: 34, [PHONE]: 25}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.045em'},

  // ---- footer ----
  footer: {marginBlockStart: {default: 120, [PHONE]: 80}, overflow: 'hidden', backgroundColor: '#F4583A', color: '#2A0700'},
  footIn: {display: 'flex', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', paddingBlockStart: 36},
  footLink: {color: 'inherit', fontWeight: 600, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
  footLinks: {display: 'flex', columnGap: 22, rowGap: 2, flexWrap: 'wrap'},
  scraps: {display: 'block', width: '100%', height: {default: 230, [PHONE]: 150}},

  // ---- case ----
  caseBody: {paddingInline: 16, paddingBlockEnd: 8},
  caseHead: {position: 'relative', height: {default: 340, [PHONE]: 230}, borderRadius: 4, overflow: 'hidden', marginBlockStart: 12},
  caseText: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 16, rowGap: {default: 14, [PHONE]: 2}, margin: 0, marginBlock: 24},
  dt: {fontWeight: 650, marginBlockStart: {default: 0, [PHONE]: 12}},
  dd: {margin: 0, textWrap: 'pretty'},
  caseFoot: {display: 'flex', justifyContent: 'space-between', gap: 8, marginInline: -12},
});

// ============= CUT PAPER =============

function PaperFilter() {
  return (
    <svg width="0" height="0" aria-hidden style={{position: 'absolute'}}>
      <filter id="of-paper" x="-10%" y="-10%" width="120%" height="125%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="rough" />
        <feDisplacementMap in="SourceGraphic" in2="rough" scale="5" result="cut" />
        <feDropShadow in="cut" dx="1" dy="5" stdDeviation="4" floodColor="#140A00" floodOpacity="0.3" />
      </filter>
    </svg>
  );
}

/** A client’s photograph, whole or moved in close. */
function Shot({client, isClose = false, alt = ''}: {client: Client; isClose?: boolean; alt?: string}) {
  const place = isClose ? {objectPosition: client.focus, transform: 'scale(2.1)', transformOrigin: client.close} : {objectPosition: client.focus};
  return <img src={client.photo} alt={alt} draggable={false} style={place} {...stylex.props(s.fill)} />;
}

const pageOf = (client: Client) => \`light-dark(\${client.day}, \${client.dusk})\`;
const inkOf = (client: Client) => \`light-dark(\${client.ink}, \${client.duskInk})\`;

/** The page before anyone is pointed at: the plaster of the studio walls. */
const STUDIO_PAGE = 'light-dark(#EFE7DA, #1E1B16)';
const STUDIO_INK = 'light-dark(#1C1710, #F6F0E4)';

function StudioMark() {
  return (
    <svg width="28" height="24" viewBox="0 0 28 24" fill="currentColor" aria-hidden>
      <path d="M0 0h17a11.5 11.5 0 0 0 0 24H0Z" />
      <path d="M20 3.2a9.2 9.2 0 0 1 0 17.6Z" />
    </svg>
  );
}

// ============= WORK =============

/** Three frames: the photograph, a close crop, the wordmark. Runs while pointed at. */
function Reel({client, isLow, onOpen}: {client: Client; isLow: boolean; onOpen: () => void}) {
  const [frame, setFrame] = useState(0);
  const [isRunning, setRunning] = useState(false);
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => setFrame(now => (now + 1) % 3), 1100);
    return () => window.clearInterval(timer);
  }, [isRunning]);
  const start = () => {
    setRunning(true);
    setFrame(1);
  };
  const stop = () => {
    setRunning(false);
    setFrame(0);
  };
  const wordSize = client.word.length > 6 ? 'clamp(64px, 8.4vw, 124px)' : 'clamp(88px, 12vw, 180px)';
  return (
    <button type="button" onClick={onOpen} onPointerEnter={start} onPointerLeave={stop} onFocus={start} onBlur={stop} {...stylex.props(s.tile)}>
      <span style={{display: 'block', backgroundColor: pageOf(client)}} {...stylex.props(s.reel, isLow && s.reelLow)}>
        <span {...stylex.props(s.frame, frame === 0 && s.frameOn)}>
          <Shot client={client} />
        </span>
        <span {...stylex.props(s.frame, frame === 1 && s.frameOn)}>
          <Shot client={client} isClose />
        </span>
        <span style={{backgroundColor: client.second, color: client.secondInk}} {...stylex.props(s.frame, frame === 2 && s.frameOn)}>
          <span style={{fontSize: wordSize}} {...stylex.props(s.word)}>
            {client.word}
          </span>
        </span>
      </span>
      <span {...stylex.props(s.tileText)}>
        <span>
          <span {...stylex.props(s.strong)}>{client.name}</span>
          <br />
          <span {...stylex.props(s.quiet)}>{client.what}</span>
        </span>
        <span aria-hidden {...stylex.props(s.ticks)}>
          {[0, 1, 2].map(i => (
            <span key={i} {...stylex.props(s.tick, frame === i && s.tickOn)} />
          ))}
        </span>
      </span>
    </button>
  );
}

function Work({onOpen}: {onOpen: (id: ClientId) => void}) {
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const shown = CLIENTS.filter(client => kind === 'all' || client.kinds.includes(kind));
  const isAll = kind === 'all';
  return (
    <>
      <div {...stylex.props(s.workHead)}>
        <h2 {...stylex.props(s.h2)}>Five we would do again</h2>
        <SegmentedControl label="Kind of work" size="lg" value={kind} onChange={value => setKind(value as Kind | 'all')}>
          {KINDS.map(item => (
            <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
          ))}
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.work)}>
        {shown.map((client, i) => {
          const isLow = !isAll || i > 1;
          const isWide = isAll && i === 0;
          const isSlim = isAll && i === 1;
          const isThird = isLow;
          return (
            <div key={client.id} {...stylex.props(isWide && s.wide, isSlim && s.slim, isThird && s.third)}>
              <Reel client={client} isLow={isLow} onOpen={() => onOpen(client.id)} />
            </div>
          );
        })}
      </div>
    </>
  );
}

function Case({id, onMove, onClose}: {id: ClientId; onMove: (id: ClientId) => void; onClose: () => void}) {
  const at = CLIENTS.findIndex(client => client.id === id);
  const client = CLIENTS[at];
  const before = CLIENTS[(at + CLIENTS.length - 1) % CLIENTS.length];
  const next = CLIENTS[(at + 1) % CLIENTS.length];
  return (
    <>
      <DialogHeader title={client.name} subtitle={client.what} onOpenChange={onClose} />
      <div {...stylex.props(s.caseBody)}>
      <div style={{backgroundColor: pageOf(client)}} {...stylex.props(s.caseHead)}>
        <Shot key={id} client={client} alt={client.alt} />
      </div>
      <dl {...stylex.props(s.caseText)}>
        <dt {...stylex.props(s.dt)}>What they had</dt>
        <dd {...stylex.props(s.dd)}>{client.asked}</dd>
        <dt {...stylex.props(s.dt)}>What we made</dt>
        <dd {...stylex.props(s.dd)}>{client.made}</dd>
        <dt {...stylex.props(s.dt)}>What happened</dt>
        <dd {...stylex.props(s.dd)}>{client.after}</dd>
      </dl>
      <div {...stylex.props(s.caseFoot)}>
        <Button size="lg" variant="ghost" label={before.name} icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={() => onMove(before.id)} />
        <Button size="lg" variant="ghost" label={next.name} endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => onMove(next.id)} />
      </div>
      </div>
    </>
  );
}

// ============= BRIEF =============

function Brief() {
  const [picked, setPicked] = useState<string[]>(['name', 'mark', 'boxes', 'signs']);
  const [start, setStart] = useState('may');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const parts = PARTS.filter(part => picked.includes(part.id));
  const price = parts.reduce((sum, part) => sum + part.price, 0);
  // Jobs overlap: the longest runs in full, the others run at half length beside it.
  const longest = Math.max(0, ...parts.map(part => part.weeks));
  const weeks = longest + Math.ceil((parts.reduce((sum, part) => sum + part.weeks, 0) - longest) / 2);
  const month = STARTS.find(item => item.id === start) ?? STARTS[0];
  const toggle = (id: string) => {
    setPicked(now => (now.includes(id) ? now.filter(item => item !== id) : [...now, id]));
    setSent(false);
  };
  const send = () => {
    if (parts.length === 0) setError('Choose at least one thing first');
    else if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setSent(true);
    else setError(email.trim() === '' ? 'Enter your email' : 'That address is missing something');
  };
  return (
    <div {...stylex.props(s.brief)}>
      <div>
        {PARTS.map(part => (
          <div key={part.id} {...stylex.props(s.part)}>
            <CheckboxInput label={part.name} description={part.note} value={picked.includes(part.id)} onChange={() => toggle(part.id)} />
            <div {...stylex.props(s.partCost, s.num)}>
              <div {...stylex.props(s.strong)}>{usd(part.price)}</div>
              <div {...stylex.props(s.quiet)}>{part.weeks} weeks</div>
            </div>
          </div>
        ))}
        <div aria-live="polite" {...stylex.props(s.total)}>
          <span {...stylex.props(s.totalBig)}>{usd(price)}</span>
          <span>{weeks > 0 ? \`\${weeks} weeks, because some of it overlaps\` : 'Nothing chosen yet'}</span>
        </div>
      </div>
      <div>
        <div {...stylex.props(s.pile)}>
          {parts.length === 0 && <div {...stylex.props(s.blank)}>Choose something and it lands here</div>}
          {parts.map((part, i) => {
            const lean = [-2.2, 1.6, -0.9, 2.4, -1.5][i];
            return (
              <div key={part.id} style={{backgroundColor: part.paper, color: part.ink, insetBlockEnd: i * 48, transform: \`translateX(\${lean * 4}px) rotate(\${lean}deg)\`}} {...stylex.props(s.sheet)}>
                {part.name}
              </div>
            );
          })}
        </div>
        {isSent ? (
          <p role="status" {...stylex.props(s.sub)}>
            Got it. Ada will write to {email.trim()} within two days with questions, and we will hold a place in {month.label}.
          </p>
        ) : (
          <div {...stylex.props(s.form)}>
            <div>
              <SegmentedControl label="Start in" size="lg" layout="fill" value={start} onChange={setStart}>
                {STARTS.map(item => (
                  <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                ))}
              </SegmentedControl>
              <div style={{marginBlockStart: 8}} {...stylex.props(s.quiet)}>
                {month.note} for a {month.label} start
              </div>
            </div>
            <TextInput
              type="email"
              size="lg"
              label="Your email"
              value={email}
              onChange={value => {
                setEmail(value);
                setError('');
              }}
              onEnter={send}
              status={error ? {type: 'error', message: error} : undefined}
              width="100%"
            />
            <Button variant="primary" label="Send this brief" onClick={send} xstyle={s.cta} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function AgencyPortfolioLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [shownId, setShownId] = useState<ClientId | null>(null);
  const [openId, setOpenId] = useState<ClientId | null>(null);
  const workRef = useRef<HTMLElement>(null);
  const briefRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const client = CLIENTS.find(item => item.id === shownId);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Work', onClick: () => go(workRef)},
    {label: 'Prices', onClick: () => go(briefRef)},
    {label: 'People', onClick: () => go(peopleRef)},
  ];
  const page = {...theme, '--of-page': client ? pageOf(client) : STUDIO_PAGE, '--of-ink': client ? inkOf(client) : STUDIO_INK} as CSSProperties;
  // Buttons that sit on a client's colour borrow that client's ink.
  const onPage = {'--color-accent': 'var(--of-ink)', '--color-on-accent': 'var(--of-page)', '--color-text-primary': 'var(--of-ink)'} as CSSProperties;

  return (
    <div style={page} {...stylex.props(s.root)}>
      <PaperFilter />
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div style={onPage} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <StudioMark />
                Offcut
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Start a project" onClick={() => go(briefRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div {...stylex.props(s.heroWords)}>
                    <h1 {...stylex.props(s.intro)}>Offcut is a studio of seven. We draw names, boxes, and signs, and we start with paper models.</h1>
                    <ul {...stylex.props(s.index)}>
                      {CLIENTS.map(item => {
                        const isOn = item.id === shownId;
                        return (
                          <li key={item.id}>
                            <button type="button" onPointerEnter={event => event.pointerType === 'mouse' && setShownId(item.id)} onFocus={event => event.currentTarget.matches(':focus-visible') && setShownId(item.id)} onClick={() => (isOn ? setOpenId(item.id) : setShownId(item.id))} {...stylex.props(s.entry, !client && s.entryRest, isOn && s.entryOn)}>
                              {item.name}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <div style={onPage} {...stylex.props(s.what)}>
                      <Button variant="primary" label={client ? 'See the case' : 'See the work'} onClick={() => (client ? setOpenId(client.id) : go(workRef))} xstyle={s.cta} />
                      <span {...stylex.props(s.whatText)}>{client ? client.what : 'Pick a name, or come by on a Thursday'}</span>
                    </div>
                  </div>
                  <div {...stylex.props(s.picture)}>
                    <img src={STUDIO_PHOTO} alt="The Offcut studio: a long table of paper models and drawings under tall arched windows" style={{objectPosition: '34% 50%'}} {...stylex.props(s.shot, !client && s.shotOn)} />
                    {CLIENTS.map(item => (
                      <img key={item.id} src={item.photo} alt={item.id === shownId ? item.alt : ''} style={{objectPosition: item.focus}} {...stylex.props(s.shot, item.id === shownId && s.shotOn)} />
                    ))}
                  </div>
                </div>
              </section>

              <section ref={workRef} {...stylex.props(s.wrap, s.section)}>
                <Work onOpen={setOpenId} />
              </section>

              <section ref={briefRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>What it costs</h2>
                <Brief />
              </section>

              <section ref={peopleRef} {...stylex.props(s.wrap, s.section, s.people)}>
                <div>
                  <h2 {...stylex.props(s.h2)}>Seven of us</h2>
                  <p style={{marginBlockStart: 16}} {...stylex.props(s.sub)}>
                    Everyone you meet does the work. There is no account manager, and one of us is a dog.
                  </p>
                </div>
                <ul {...stylex.props(s.names)}>
                  {PEOPLE.map(([name, role]) => (
                    <li key={name} {...stylex.props(s.person)}>
                      <span {...stylex.props(s.personName)}>{name}</span>
                      <span {...stylex.props(s.quiet)}>{role}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Offcut, 9 Papermill Yard, Bristol. Come by on a Thursday.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['hello@offcut.example', 'Shop', 'Prints', 'Privacy'].map(link => (
                    <a key={link} href="#agency-portfolio-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
              <svg viewBox="0 0 1440 230" preserveAspectRatio="xMidYMax slice" aria-hidden {...stylex.props(s.scraps)}>
                {SCRAPS.map(([d, fill], i) => (
                  <g key={i} filter="url(#of-paper)">
                    <path d={d} fill={fill} />
                  </g>
                ))}
              </svg>
            </footer>
          </LayoutContent>
        }
      />
      <Dialog isOpen={openId !== null} onOpenChange={() => setOpenId(null)} width={760}>
        {openId && <Case id={openId} onMove={setOpenId} onClose={() => setOpenId(null)} />}
      </Dialog>
    </div>
  );
}

/** The floor of the studio: what is left when the shapes are cut out. */
const SCRAPS: [string, string][] = [
  ['M-20 240 C 60 60 180 90 250 150 C 300 190 300 210 330 240 Z', '#2B62E3'],
  ['M210 240 L 260 96 L 420 130 L 470 240 Z M 316 150 a 34 34 0 1 0 0.1 0 Z', '#FFC93C'],
  ['M400 240 C 400 130 500 90 560 140 C 610 60 720 90 730 240 Z', '#F6F1E4'],
  ['M650 240 L 700 120 L 760 170 L 820 70 L 880 180 L 930 130 L 980 240 Z', '#1E6B49'],
  ['M900 240 a 120 120 0 0 1 240 0 h -54 a 66 66 0 0 0 -132 0 Z', '#F2B9CB'],
  ['M1080 240 C 1120 110 1220 140 1240 60 C 1330 90 1350 170 1470 130 V 240 Z', '#1D1A4B'],
];
`;export{e as default};