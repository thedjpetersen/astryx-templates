var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Library Hold Fulfillment — the morning round at a branch library: find the
 * requested books, check them in, tell the readers.
 *
 * Frame: LayoutHeader (mark, branch, round) | LayoutContent: headline, shelf
 * map with the walking route, picklist grouped by shelf range | LayoutPanel
 * 432: check-in desk with the printed hold slip, then reader notices.
 *
 * One list of holds drives everything. Finding, checking in, or losing a book
 * moves its dot on the map, its row, the slip, and the notice queue together.
 *
 * Responsive contract:
 * - >=1100px: picklist and desk side by side, each with its own scroll.
 * - <1100px: a SegmentedControl switches between Find, Check in, and Notices.
 * - <=640px: rows drop the reader column; the map keeps its short labels.
 *
 * Container policy: rows on the page surface; the slip is the only card.
 *
 * Fixture policy: fourteen holds, one branch, one morning. No clocks or
 * randomness.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ChevronDownIcon, MailIcon, MessageSquareIcon, PhoneIcon, ScanBarcodeIcon} from 'lucide-react';

// ============= MODEL =============

type Status = 'shelf' | 'missing' | 'pulled' | 'ready' | 'transit' | 'waiting' | 'cancelled';
type Contact = 'email' | 'text' | 'call';
type Format = 'book' | 'picture' | 'audio' | 'film';

interface Range {
  id: string;
  name: string;
  short: string;
  aisle: string;
  /** Index of the first bookcase on the map, and how many it covers. */
  bay: number;
  span: number;
}

const RANGES: Range[] = [
  {id: 'fic-a', name: 'Fiction A–G', short: 'A–G', aisle: 'Aisle 2', bay: 1, span: 2},
  {id: 'fic-h', name: 'Fiction H–P', short: 'H–P', aisle: 'Aisle 5', bay: 4, span: 2},
  {id: 'non', name: 'Nonfiction 500–799', short: '500s', aisle: 'Aisle 9', bay: 8, span: 3},
  {id: 'kids', name: 'Picture books and media', short: 'Kids', aisle: 'Aisle 13', bay: 12, span: 2},
];
const BAYS = 15;

interface Hold {
  id: string;
  title: string;
  author: string;
  callNumber: string;
  barcode: string;
  range: string;
  format: Format;
  /** Height and cover colour of the spine drawing. */
  spine: [number, string];
  reader: string;
  card: string;
  branch: 'Central' | 'Eastgate' | 'River North';
  contact: Contact;
  status: Status;
  slot?: string;
  notice?: 'queued' | 'sent';
}

const INITIAL: Hold[] = [
  {id: 'h1', title: 'The Blind Assassin', author: 'Margaret Atwood', callNumber: 'FIC ATW', barcode: '30041 7728 2236', range: 'fic-a', format: 'book', spine: [30, 'var(--lh-spine-1)'], reader: 'Mateo Reyes', card: '4417', branch: 'Central', contact: 'text', status: 'ready', slot: 'B 11', notice: 'queued'},
  {id: 'h2', title: 'Kindred', author: 'Octavia E. Butler', callNumber: 'FIC BUT', barcode: '30041 6190 2208', range: 'fic-a', format: 'book', spine: [26, 'var(--lh-spine-2)'], reader: 'Lena Fischer', card: '0932', branch: 'Eastgate', contact: 'email', status: 'pulled'},
  {id: 'h3', title: 'Piranesi', author: 'Susanna Clarke', callNumber: 'FIC CLA', barcode: '30041 8812 7365', range: 'fic-a', format: 'book', spine: [25, 'var(--lh-spine-3)'], reader: 'Joon-ho Bae', card: '5521', branch: 'Central', contact: 'email', status: 'shelf'},
  {id: 'h4', title: 'The Round House', author: 'Louise Erdrich', callNumber: 'FIC ERD', barcode: '30041 5077 1946', range: 'fic-a', format: 'book', spine: [28, 'var(--lh-spine-4)'], reader: 'Esme Whitfield', card: '7780', branch: 'Central', contact: 'call', status: 'missing', notice: 'queued'},
  {id: 'h5', title: 'Homegoing', author: 'Yaa Gyasi', callNumber: 'FIC GYA', barcode: '30041 9934 6012', range: 'fic-a', format: 'book', spine: [28, 'var(--lh-spine-5)'], reader: 'Dana Okafor', card: '3164', branch: 'River North', contact: 'text', status: 'shelf'},
  {id: 'h6', title: 'The Remains of the Day', author: 'Kazuo Ishiguro', callNumber: 'FIC ISH', barcode: '30041 2251 8890', range: 'fic-h', format: 'book', spine: [25, 'var(--lh-spine-6)'], reader: 'Mateo Reyes', card: '4417', branch: 'Central', contact: 'text', status: 'shelf'},
  {id: 'h7', title: 'The Left Hand of Darkness', author: 'Ursula K. Le Guin', callNumber: 'FIC LEG', barcode: '30041 4406 3571', range: 'fic-h', format: 'book', spine: [24, 'var(--lh-spine-3)'], reader: 'Priya Nair', card: '2046', branch: 'Central', contact: 'email', status: 'shelf'},
  {id: 'h8', title: 'Wolf Hall', author: 'Hilary Mantel', callNumber: 'FIC MAN', barcode: '30041 7019 5528', range: 'fic-h', format: 'book', spine: [32, 'var(--lh-spine-1)'], reader: 'Tom Hallward', card: '9903', branch: 'Eastgate', contact: 'call', status: 'shelf'},
  {id: 'h11', title: 'Basin and Range', author: 'John McPhee', callNumber: '557.9 MCP', barcode: '30041 6642 9087', range: 'non', format: 'book', spine: [27, 'var(--lh-spine-2)'], reader: 'Walt Brennan', card: '1275', branch: 'River North', contact: 'call', status: 'shelf'},
  {id: 'h9', title: 'Salt, Fat, Acid, Heat', author: 'Samin Nosrat', callNumber: '641.5 NOS', barcode: '30041 3380 7714', range: 'non', format: 'book', spine: [32, 'var(--lh-spine-4)'], reader: 'Ines Duarte', card: '6618', branch: 'Central', contact: 'email', status: 'shelf'},
  {id: 'h10', title: 'The Shape of Design', author: 'Frank Chimero', callNumber: '745.4 CHI', barcode: '30041 1187 0453', range: 'non', format: 'book', spine: [24, 'var(--lh-spine-6)'], reader: 'Joon-ho Bae', card: '5521', branch: 'Central', contact: 'email', status: 'shelf'},
  {id: 'h12', title: 'Last Stop on Market Street', author: 'Matt de la Peña', callNumber: 'J PIC DEL', barcode: '30041 8025 3349', range: 'kids', format: 'picture', spine: [30, 'var(--lh-spine-5)'], reader: 'Dana Okafor', card: '3164', branch: 'Central', contact: 'text', status: 'shelf'},
  {id: 'h13', title: 'My Neighbor Totoro', author: 'Hayao Miyazaki', callNumber: 'J DVD MYN', barcode: '30041 5513 6726', range: 'kids', format: 'film', spine: [30, 'var(--lh-spine-3)'], reader: 'Ana Sousa', card: '8359', branch: 'Eastgate', contact: 'text', status: 'transit', notice: 'sent'},
  {id: 'h14', title: 'The Wild Robot', author: 'Peter Brown', callNumber: 'J CD BRO', barcode: '30041 9276 4180', range: 'kids', format: 'audio', spine: [24, 'var(--lh-spine-1)'], reader: 'Ines Duarte', card: '6618', branch: 'Central', contact: 'email', status: 'shelf'},
];

const FIRST_SLOT = 12;
const isFound = (hold: Hold) => ['pulled', 'ready', 'transit'].includes(hold.status);

function noticeFor(hold: Hold): {label: string; body: string} {
  const first = hold.reader.split(' ')[0];
  switch (hold.status) {
    case 'ready':
      return {
        label: 'Ready to pick up',
        body: \`Hi \${first}, \${hold.title} is on the hold shelf at Central under \${hold.slot}. We will keep it until Saturday, July 18.\`,
      };
    case 'transit':
      return {
        label: \`On its way to \${hold.branch}\`,
        body: \`Hi \${first}, we found \${hold.title} and it is going to \${hold.branch} on the noon van. We will write again when it arrives.\`,
      };
    case 'waiting':
      return {
        label: 'Coming from Eastgate',
        body: \`Hi \${first}, our copy of \${hold.title} is missing, so Eastgate is sending theirs. Expect it by Friday, July 10.\`,
      };
    case 'cancelled':
      return {
        label: 'Hold cancelled',
        body: \`Hi \${first}, we are sorry. Our only copy of \${hold.title} is lost, so we cancelled your hold. Ask us to borrow it from another library.\`,
      };
    default:
      return {
        label: 'Delayed',
        body: \`Hi \${first}, \${hold.title} is not on its shelf. We are looking for it and will write again tomorrow.\`,
      };
  }
}
/** The code printed on a slip: three letters of the last name, then card digits. */
function slipCode(hold: Hold): string {
  const last = hold.reader.split(' ').slice(-1)[0];
  return \`\${last.slice(0, 3).toUpperCase()} \${hold.card}\`;
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--lh-brand': 'light-dark(#1D6A50, #7AD3AE)',
  '--lh-on-brand': 'light-dark(#FFFFFF, #06251A)',
  '--lh-brand-soft': 'light-dark(#D5EBE1, #1D3B30)',
  '--lh-case': 'light-dark(#D3DCE6, #34373C)',
  '--lh-floor': 'light-dark(#FFFFFF, #1A1B1D)',
  '--lh-missing': 'light-dark(#C4271F, #FF8B82)',
  '--lh-slip': 'light-dark(#FFFDF6, #26241F)',
  '--lh-slip-edge': 'light-dark(#E6DFCB, #423E33)',
  '--lh-spine-1': 'light-dark(#8C2F39, #B4525C)',
  '--lh-spine-2': 'light-dark(#C46A2B, #D48548)',
  '--lh-spine-3': 'light-dark(#2F6F8F, #4E92B3)',
  '--lh-spine-4': 'light-dark(#B8912F, #C9A54A)',
  '--lh-spine-5': 'light-dark(#3E7B52, #5A9C70)',
  '--lh-spine-6': 'light-dark(#5B4E8C, #8376B8)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  headerNote: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  views: {
    paddingBlockStart: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },

  main: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1000,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: {default: '36px', [COMPACT]: '32px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  note: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  warn: {color: 'var(--lh-missing)', fontWeight: 600},

  // ---- map ----
  map: {
    position: 'relative',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--lh-floor)',
    paddingBlockStart: 'var(--spacing-3)',
    paddingBlockEnd: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
  },
  mapSvg: {display: 'block', width: '100%', height: {default: 112, [COMPACT]: 104}},
  bayCase: {fill: 'var(--lh-case)'},
  bayCaseOn: {fill: 'var(--lh-brand-soft)'},
  bayCaseNow: {fill: 'var(--lh-brand)', fillOpacity: 0.32},
  route: {
    fill: 'none',
    stroke: 'var(--lh-brand)',
    strokeWidth: 2,
    strokeDasharray: '2 5',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  },
  mapStage: {position: 'relative'},
  dot: {
    position: 'absolute',
    boxSizing: 'border-box',
    width: 14,
    height: 14,
    marginInlineStart: -7,
    marginBlockStart: -7,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--lh-brand)',
    backgroundColor: 'var(--lh-floor)',
    color: 'var(--lh-on-brand)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    transitionProperty: 'background-color',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  dotFound: {backgroundColor: 'var(--lh-brand)'},
  dotMissing: {borderColor: 'var(--lh-missing)', backgroundColor: 'var(--lh-missing)'},
  mapLabels: {position: 'relative', height: 28, marginBlockStart: 'var(--spacing-1)'},
  mapLabel: {
    position: 'absolute',
    transform: 'translateX(-50%)',
    height: 28,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  mapLabelNow: {color: 'var(--lh-brand)', fontWeight: 700},

  // ---- picklist ----
  group: {scrollMarginBlockStart: 'var(--spacing-4)'},
  groupHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    paddingBlockEnd: 'var(--spacing-2)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  groupName: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},
  groupCount: {
    marginInlineStart: 'auto',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  rows: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    paddingBlock: 'var(--spacing-2)',
  },
  rowGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: '32px 32px minmax(0, 1fr) 96px 148px 132px',
      [COMPACT]: '32px 28px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-3)', [COMPACT]: 'var(--spacing-2)'},
    minHeight: 48,
  },
  check: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 44,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: 'none',
  },
  checkRing: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    color: 'transparent',
    boxShadow: {default: 'none', ':is(button:focus-visible *)': '0 0 0 2px var(--color-accent)'},
  },
  checkOn: {borderColor: 'var(--lh-brand)', backgroundColor: 'var(--lh-brand)', color: 'var(--lh-on-brand)'},
  spine: {display: 'block', width: 28, height: 40, flexShrink: 0},
  bookTitle: {
    display: 'block',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: {default: 'nowrap', [COMPACT]: 'normal'},
  },
  small: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  call: {fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  callWide: {display: {default: 'block', [COMPACT]: 'none'}, minWidth: 0},
  callInline: {display: {default: 'none', [COMPACT]: 'block'}},
  barcode: {fontVariantNumeric: 'tabular-nums'},
  reader: {display: {default: 'block', [COMPACT]: 'none'}, minWidth: 0, fontSize: 14, lineHeight: '20px'},
  act: {display: 'flex', justifyContent: 'flex-end', alignItems: 'center', minWidth: 0},
  place: {textAlign: 'end', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--lh-brand)', whiteSpace: 'nowrap'},
  placeMuted: {color: 'var(--color-text-secondary)', fontWeight: 500},
  ghost: {marginInlineEnd: -10},
  lost: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: {default: 'var(--spacing-2)', [COMPACT]: 'var(--spacing-1)'},
    marginInlineStart: {default: 88, [COMPACT]: 40},
    paddingBlockStart: 'var(--spacing-1)',
    paddingBlockEnd: 'var(--spacing-2)',
  },

  // ---- desk ----
  desk: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)', padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'}},
  deskWide: {maxWidth: 560, width: '100%', marginInline: 'auto', boxSizing: 'border-box'},
  sectionTitle: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  scan: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  scanRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 'var(--spacing-2)', alignItems: 'start'},
  cart: {marginBlockStart: 'var(--spacing-4)'},
  cartRow: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 'var(--spacing-3)'},
  slip: {
    position: 'relative',
    marginBlockStart: 'var(--spacing-1)',
    paddingBlock: 'var(--spacing-5)',
    paddingInline: 'var(--spacing-5)',
    backgroundColor: 'var(--lh-slip)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--lh-slip-edge)',
    borderBlockStartStyle: 'dashed',
    borderRadius: '2px 2px 12px 12px',
    boxShadow: 'var(--shadow-low)',
  },
  slipCode: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 44,
    lineHeight: '48px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  slipPlace: {fontSize: 17, lineHeight: '24px', fontWeight: 600, color: 'var(--lh-brand)'},
  slipBook: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 'var(--spacing-4)',
    marginBlockStart: 'var(--spacing-4)',
    paddingBlockStart: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--lh-slip-edge)',
  },
  slipText: {minWidth: 0},
  bars: {display: 'block', width: 120, height: 36, flexShrink: 0},
  barsInk: {fill: 'var(--color-text-primary)'},

  // ---- notices ----
  noticeHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32},
  noticeRow: {borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  notice: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) 16px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 56,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 'var(--radius-inner)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  noticeName: {display: 'block', fontWeight: 600, lineHeight: '20px'},
  chevron: {
    display: 'inline-flex',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},
  body: {
    marginBlockStart: 0,
    marginBlockEnd: 'var(--spacing-4)',
    marginInlineStart: 32,
    marginInlineEnd: 0,
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  sent: {marginBlockStart: 'var(--spacing-3)', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 6},
});

// ============= DRAWINGS =============

/** The object as it looks on the shelf: a spine, a picture book, a case. */
function Spine({hold}: {hold: Hold}) {
  const [height, color] = hold.spine;
  const y = (40 - height) / 2;
  if (hold.format === 'film') {
    return (
      <svg viewBox="0 0 28 40" aria-hidden="true" {...stylex.props(s.spine)}>
        <rect x="4" y={y} width="20" height={height} rx="2" fill={color} />
        <circle cx="14" cy={y + height / 2} r="6" fill="#FFFFFF" fillOpacity="0.85" />
        <circle cx="14" cy={y + height / 2} r="2" fill={color} />
      </svg>
    );
  }
  if (hold.format === 'audio') {
    return (
      <svg viewBox="0 0 28 40" aria-hidden="true" {...stylex.props(s.spine)}>
        <rect x="2" y={y} width="24" height={height} rx="2.5" fill={color} />
        <path d={\`M9 \${y + 9}v6M14 \${y + 6}v12M19 \${y + 9}v6\`} stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (hold.format === 'picture') {
    return (
      <svg viewBox="0 0 28 40" aria-hidden="true" {...stylex.props(s.spine)}>
        <rect x="2" y={y + 4} width="24" height={height - 4} rx="1.5" fill={color} />
        <circle cx="18" cy={y + 12} r="3" fill="#FFFFFF" fillOpacity="0.9" />
        <path d={\`M4 \${y + height - 2}l7-9 5 5 4-4 5 8z\`} fill="#FFFFFF" fillOpacity="0.55" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 40" aria-hidden="true" {...stylex.props(s.spine)}>
      <rect x="8" y={y} width="12" height={height} rx="1.5" fill={color} />
      <rect x="8" y={y + 4} width="12" height="1.5" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="8" y={y + 7} width="12" height="1.5" fill="#FFFFFF" fillOpacity="0.3" />
      <rect x="9.5" y={y + height - 5.5} width="9" height="3.5" rx="0.5" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
}

function Barcode({digits}: {digits: string}) {
  const bars: ReactNode[] = [];
  let x = 0;
  [...digits.replace(/ /g, '')].forEach((digit, index) => {
    const n = Number(digit);
    const widths = [1 + (n % 3), 1 + ((n + index) % 2), 1 + ((n >> 1) % 3), 1 + (index % 2)];
    bars.push(<rect key={\`\${index}a\`} x={x} width={widths[0]} height={36} />);
    x += widths[0] + widths[1];
    bars.push(<rect key={\`\${index}b\`} x={x} width={widths[2]} height={36} />);
    x += widths[2] + widths[3];
  });
  return (
    <svg viewBox={\`0 0 \${x} 36\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.bars)}>
      <g {...stylex.props(s.barsInk)}>{bars}</g>
    </svg>
  );
}

const BAY_WIDTH = 100 / BAYS;

/** Bookcases from above, the walking route between them, one dot per hold. */
function ShelfMap({holds, current, onPick}: {holds: Hold[]; current: string | null; onPick: (range: string) => void}) {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const lanes = RANGES.flatMap(range => [range.bay * BAY_WIDTH, (range.bay + range.span) * BAY_WIDTH]);
  // Down one side of each range, up the other.
  const route = [\`M0 94\`, ...lanes.map((x, index) => (index % 2 === 0 ? \`H\${x}V6\` : \`H\${x}V94\`)), 'H100'].join('');
  return (
    <section aria-label="Shelf map" {...stylex.props(s.map)}>
      <div {...stylex.props(s.mapStage)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.mapSvg)}>
          {Array.from({length: BAYS}, (_, index) => {
            const range = RANGES.find(item => index >= item.bay && index < item.bay + item.span);
            return (
              <rect
                key={index}
                x={index * BAY_WIDTH + 1}
                y={16}
                width={BAY_WIDTH - 2}
                height={68}
                rx={0.6}
                ry={3}
                {...stylex.props(s.bayCase, Boolean(range) && s.bayCaseOn, Boolean(range) && range?.id === current && s.bayCaseNow)}
              />
            );
          })}
          <path d={route} {...stylex.props(s.route)} />
        </svg>
        {RANGES.map(range => {
          const inRange = holds.filter(hold => hold.range === range.id);
          return inRange.map((hold, index) => {
            const bay = range.bay + (index % range.span);
            const rowsInBay = Math.ceil(inRange.length / range.span);
            const row = Math.floor(index / range.span);
            const isLost = hold.status === 'missing' || hold.status === 'waiting' || hold.status === 'cancelled';
            return (
              <span
                key={hold.id}
                aria-hidden="true"
                style={{left: \`\${(bay + 0.5) * BAY_WIDTH}%\`, top: \`\${20 + ((row + 0.5) / rowsInBay) * 60}%\`}}
                {...stylex.props(s.dot, isFound(hold) && s.dotFound, isLost && s.dotMissing)}
              />
            );
          });
        })}
      </div>
      <div {...stylex.props(s.mapLabels)}>
        {RANGES.map(range => (
          <button
            key={range.id}
            type="button"
            aria-label={\`Go to \${range.name}\`}
            onClick={() => onPick(range.id)}
            style={{left: \`\${(range.bay + range.span / 2) * BAY_WIDTH}%\`}}
            {...stylex.props(s.mapLabel, range.id === current && s.mapLabelNow)}>
            {isCompact ? range.short : range.aisle}
          </button>
        ))}
      </div>
    </section>
  );
}

// ============= PICKLIST =============

interface HoldRowProps {
  hold: Hold;
  onStatus: (status: Status) => void;
  onCheckIn: () => void;
}

function HoldRow({hold, onStatus, onCheckIn}: HoldRowProps) {
  const isOn = isFound(hold);
  const isLocked = !['shelf', 'pulled', 'missing'].includes(hold.status);
  return (
    <li {...stylex.props(s.row)}>
      <div {...stylex.props(s.rowGrid)}>
        <button
          type="button"
          role="checkbox"
          aria-checked={isOn}
          aria-label={\`Found \${hold.title}\`}
          disabled={isLocked}
          onClick={() => onStatus(hold.status === 'pulled' ? 'shelf' : 'pulled')}
          {...stylex.props(s.check)}>
          <span {...stylex.props(s.checkRing, isOn && s.checkOn)}>
            <CheckIcon size={15} strokeWidth={3.25} aria-hidden="true" />
          </span>
        </button>
        <Spine hold={hold} />
        <span style={{minWidth: 0}}>
          <span {...stylex.props(s.bookTitle)}>{hold.title}</span>
          <span {...stylex.props(s.small)}>{hold.author}</span>
          <span {...stylex.props(s.callInline, s.call)}>{hold.callNumber}</span>
        </span>
        <span {...stylex.props(s.callWide)}>
          <span {...stylex.props(s.call)}>{hold.callNumber}</span>
          <span {...stylex.props(s.small, s.barcode)}>{hold.barcode.slice(-4)}</span>
        </span>
        <span {...stylex.props(s.reader)}>
          <span {...stylex.props(s.small)} style={{color: 'inherit', fontSize: 14}}>
            {hold.reader}
          </span>
          <span {...stylex.props(s.small)}>{hold.branch === 'Central' ? 'Pickup here' : \`Pickup at \${hold.branch}\`}</span>
        </span>
        <span {...stylex.props(s.act)}>
          {hold.status === 'shelf' && (
            <span {...stylex.props(s.ghost)}>
              <Button label={\`Can’t find \${hold.title}\`} size="sm" variant="ghost" onClick={() => onStatus('missing')}>
                Can’t find it
              </Button>
            </span>
          )}
          {hold.status === 'pulled' && (
            <Button label={\`Check in \${hold.title}\`} size="sm" onClick={onCheckIn}>
              Check in
            </Button>
          )}
          {hold.status === 'missing' && <span {...stylex.props(s.place, s.warn)}>Missing</span>}
          {hold.status === 'ready' && <span {...stylex.props(s.place)}>Shelf {hold.slot}</span>}
          {hold.status === 'transit' && <span {...stylex.props(s.place)}>{hold.branch} bin</span>}
          {hold.status === 'waiting' && <span {...stylex.props(s.place, s.placeMuted)}>From Eastgate</span>}
          {hold.status === 'cancelled' && <span {...stylex.props(s.place, s.placeMuted)}>Cancelled</span>}
        </span>
      </div>
      {hold.status === 'missing' && (
        <div {...stylex.props(s.lost)}>
          <Button label={\`Found \${hold.title}\`} size="sm" onClick={() => onStatus('pulled')}>
            Found it
          </Button>
          <Button label={\`Send the Eastgate copy of \${hold.title}\`} size="sm" onClick={() => onStatus('waiting')}>
            Ask Eastgate
          </Button>
          <Button label={\`Cancel the hold on \${hold.title}\`} size="sm" variant="ghost" onClick={() => onStatus('cancelled')}>
            Cancel hold
          </Button>
        </div>
      )}
    </li>
  );
}

// ============= DESK =============

interface CheckInProps {
  hold: Hold | null;
  /** Found books waiting to be checked in, listed when the picklist is hidden. */
  cart: Hold[];
  onScan: (code: string) => string | null;
}

function CheckIn({hold, cart, onScan}: CheckInProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    if (code.trim() === '') return;
    const problem = onScan(code);
    setError(problem);
    if (!problem) setCode('');
  };
  return (
    <section aria-label="Check in" {...stylex.props(s.scan)}>
      <h2 {...stylex.props(s.sectionTitle)}>Check in</h2>
      <div {...stylex.props(s.scanRow)}>
        <TextInput
          label="Barcode"
          isLabelHidden
          size="lg"
          width="100%"
          placeholder="Scan, or type the last 4 digits"
          startIcon={ScanBarcodeIcon}
          value={code}
          onChange={value => {
            setCode(value);
            setError(null);
          }}
          onEnter={submit}
          status={error ? {type: 'error', message: error} : undefined}
        />
        <Button label="Check in" size="lg" variant="primary" onClick={submit} />
      </div>
      {hold && (
        <div aria-live="polite" {...stylex.props(s.slip)}>
          <p {...stylex.props(s.slipCode)}>{slipCode(hold)}</p>
          <span {...stylex.props(s.slipPlace)}>
            {hold.status === 'ready' ? \`Hold shelf \${hold.slot}\` : \`Van bin for \${hold.branch}\`}
          </span>
          <div {...stylex.props(s.slipBook)}>
            <span {...stylex.props(s.slipText)}>
              <span {...stylex.props(s.bookTitle)}>{hold.title}</span>
              <span {...stylex.props(s.small)}>{hold.status === 'ready' ? 'Keep until July 18' : 'Leaves at noon'}</span>
            </span>
            <Barcode digits={hold.barcode} />
          </div>
        </div>
      )}
      {cart.length > 0 && (
        <div {...stylex.props(s.cart)}>
          <h3 {...stylex.props(s.groupName)}>On the cart</h3>
          <ul {...stylex.props(s.rows)}>
            {cart.map(item => (
              <li key={item.id} {...stylex.props(s.row, s.cartRow)}>
                <Spine hold={item} />
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.bookTitle)}>{item.title}</span>
                  <span {...stylex.props(s.small)}>{item.callNumber}</span>
                </span>
                <Button label={\`Check in \${item.title}\`} size="sm" onClick={() => onScan(item.barcode)}>
                  Check in
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const CONTACT = {
  email: {icon: MailIcon, label: 'By email'},
  text: {icon: MessageSquareIcon, label: 'By text'},
  call: {icon: PhoneIcon, label: 'By phone call'},
};

function Notices({holds, sentNote, onSend}: {holds: Hold[]; sentNote: string; onSend: () => void}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const queued = holds.filter(hold => hold.notice === 'queued');
  return (
    <section aria-label="Reader notices">
      <div {...stylex.props(s.noticeHead)}>
        <h2 {...stylex.props(s.sectionTitle)}>Tell readers</h2>
        {queued.length > 0 && (
          <Button label={queued.length === 1 ? 'Send 1 notice' : \`Send \${queued.length} notices\`} onClick={onSend} />
        )}
      </div>
      {queued.length === 0 && <EmptyState isCompact title="No one is waiting to hear" description="Check in a book to write the next notice." />}
      <ul {...stylex.props(s.rows)}>
        {queued.map(hold => {
          const notice = noticeFor(hold);
          const isOpen = openId === hold.id;
          return (
            <li key={hold.id} {...stylex.props(s.noticeRow)}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : hold.id)}
                {...stylex.props(s.notice)}>
                <Icon icon={CONTACT[hold.contact].icon} size="sm" color="secondary" aria-label={CONTACT[hold.contact].label} />
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.noticeName)}>{hold.reader}</span>
                  <span {...stylex.props(s.small)}>{notice.label}</span>
                </span>
                <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                  <ChevronDownIcon size={16} aria-hidden="true" />
                </span>
              </button>
              {isOpen && <p {...stylex.props(s.body)}>{notice.body}</p>}
            </li>
          );
        })}
      </ul>
      <div role="status" {...stylex.props(s.sent)}>
        <Icon icon={CheckIcon} size="xsm" color="inherit" />
        {sentNote}
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function LibraryHoldFulfillment() {
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const [holds, setHolds] = useState(INITIAL);
  const [slipId, setSlipId] = useState<string | null>('h1');
  const [view, setView] = useState('find');
  const [sentNote, setSentNote] = useState('1 sent this morning');

  const left = holds.filter(hold => hold.status === 'shelf');
  const missing = holds.filter(hold => hold.status === 'missing');
  const toCheckIn = holds.filter(hold => hold.status === 'pulled');
  const queued = holds.filter(hold => hold.notice === 'queued');
  const current = RANGES.find(range => left.some(hold => hold.range === range.id))?.id ?? null;

  const setStatus = (id: string, status: Status) =>
    setHolds(list =>
      list.map(hold => {
        if (hold.id !== id) return hold;
        const tellsReader = status === 'missing' || status === 'waiting' || status === 'cancelled';
        return {...hold, status, notice: tellsReader ? 'queued' : undefined};
      }),
    );

  const checkIn = (hold: Hold) => {
    const used = holds.filter(item => item.slot).length;
    const isHere = hold.branch === 'Central';
    setHolds(list =>
      list.map(item =>
        item.id === hold.id
          ? {
              ...item,
              status: isHere ? 'ready' : 'transit',
              slot: isHere ? \`B \${FIRST_SLOT + used - 1}\` : undefined,
              notice: 'queued',
            }
          : item,
      ),
    );
    setSlipId(hold.id);
  };

  const scan = (raw: string): string | null => {
    const code = raw.replace(/\\s/g, '');
    const hold = code.length >= 4 ? holds.find(item => item.barcode.replace(/ /g, '').endsWith(code)) : undefined;
    if (!hold) return 'No hold matches that barcode.';
    if (hold.status === 'ready') return \`\${hold.title} is already on shelf \${hold.slot}.\`;
    if (hold.status === 'transit') return \`\${hold.title} is already in the \${hold.branch} bin.\`;
    if (hold.status === 'cancelled') return \`The hold on \${hold.title} was cancelled.\`;
    checkIn(hold);
    return null;
  };

  const send = () => {
    const count = queued.length;
    setHolds(list => list.map(hold => (hold.notice === 'queued' ? {...hold, notice: 'sent'} : hold)));
    const total = holds.filter(hold => hold.notice === 'sent').length + count;
    setSentNote(\`\${total} sent this morning\`);
  };

  const goTo = (range: string) =>
    document.getElementById(\`lh-\${range}\`)?.scrollIntoView({block: 'start', behavior: 'smooth'});

  const slip = holds.find(hold => hold.id === slipId && (hold.status === 'ready' || hold.status === 'transit')) ?? null;

  const picklist = (
    <div {...stylex.props(s.main)}>
      <div>
        <h2 {...stylex.props(s.headline)}>
          {left.length === 0 ? 'Every shelf is checked' : \`\${left.length} \${left.length === 1 ? 'book' : 'books'} left to find\`}
        </h2>
        <p {...stylex.props(s.note)}>
          {toCheckIn.length === 0 ? 'Nothing on the cart to check in' : \`\${toCheckIn.length} on the cart to check in\`}
          {missing.length > 0 && (
            <>
              , <span {...stylex.props(s.warn)}>{missing.length} missing</span>
            </>
          )}
        </p>
      </div>
      <ShelfMap holds={holds} current={current} onPick={goTo} />
      {RANGES.map(range => {
        const items = holds.filter(hold => hold.range === range.id);
        const done = items.filter(hold => hold.status !== 'shelf').length;
        return (
          <section key={range.id} id={\`lh-\${range.id}\`} aria-label={range.name} {...stylex.props(s.group)}>
            <div {...stylex.props(s.groupHead)}>
              <h3 {...stylex.props(s.groupName)}>{range.name}</h3>
              <span {...stylex.props(s.note)}>{range.aisle}</span>
              <span {...stylex.props(s.groupCount)}>
                {done} of {items.length}
              </span>
            </div>
            <ul {...stylex.props(s.rows)}>
              {items.map(hold => (
                <HoldRow
                  key={hold.id}
                  hold={hold}
                  onStatus={status => setStatus(hold.id, status)}
                  onCheckIn={() => checkIn(hold)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
  const checkInDesk = <CheckIn hold={slip} cart={isNarrow ? toCheckIn : []} onScan={scan} />;
  const notices = <Notices holds={holds} sentNote={sentNote} onSend={send} />;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--lh-brand)" />
                <path d="M8 20.5V8.5M12 20.5V7.5M16 20.5V9.5" stroke="var(--lh-on-brand)" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M19.4 9.6l2.6 10.6" stroke="var(--lh-on-brand)" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Maplewood holds
                </Heading>
              </div>
              <span {...stylex.props(s.headerNote)}>{isNarrow ? 'Tue, July 7' : 'Morning round, Tuesday, July 7'}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Holds">
            {isNarrow && (
              <div {...stylex.props(s.views)}>
                <SegmentedControl value={view} onChange={setView} label="View" layout="fill">
                  <SegmentedControlItem value="find" label={\`Find \${left.length}\`} />
                  <SegmentedControlItem value="checkin" label={\`Check in \${toCheckIn.length}\`} />
                  <SegmentedControlItem value="notices" label={\`Notices \${queued.length}\`} />
                </SegmentedControl>
              </div>
            )}
            {(!isNarrow || view === 'find') && picklist}
            {isNarrow && view === 'checkin' && <div {...stylex.props(s.desk, s.deskWide)}>{checkInDesk}</div>}
            {isNarrow && view === 'notices' && <div {...stylex.props(s.desk, s.deskWide)}>{notices}</div>}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={432} padding={0} role="complementary" label="Check in and notices">
              <div {...stylex.props(s.desk)}>
                {checkInDesk}
                {notices}
              </div>
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};