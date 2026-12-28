var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Small Business Omnichannel & Artifacts Hub — the back room of Paloma's Cakes,
 * one baker with three places to be found and one place to keep it all.
 *
 * Frame: sticky header with four tabs (Share, Today, Books, Folders) | one
 * workspace per tab. On phones the tabs move to a bar at the bottom.
 *
 * The four tabs share one set of records. A customer books inside the phone on
 * Share and the order lands in Today with the channel it came from. Confirming
 * it puts the deposit in Books and an invoice in Folders. Logging supplies in
 * Books files the receipt for taxes. Files live once and appear in as many
 * folders as needed.
 *
 * Responsive contract:
 * - >=1100px: Share is copy, phone, and bookings side by side; the other tabs
 *   are two columns.
 * - 768-1099px: two columns, bookings under the phone.
 * - <768px: one column, bottom tab bar.
 *
 * Fixture policy: Monday, December 28, 2026, with fixed orders, ledger, and
 * files. No clocks, randomness, or network images.
 */

import {useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {BookOpenIcon, CakeSliceIcon, CheckIcon, EyeIcon, FolderIcon, SendIcon, TriangleAlertIcon} from 'lucide-react';

// ============= FIXTURES =============

type View = 'share' | 'today' | 'books' | 'folders';
type Channel = 'ig' | 'fb' | 'wa';
type Cake = 'berry' | 'citrus' | 'choc';

const CHANNELS: Record<Channel, {tag: string; name: string; where: string; color: string}> = {
  ig: {tag: 'IG', name: 'Instagram', where: 'Instagram story', color: '#A62B8A'},
  fb: {tag: 'FB', name: 'Facebook', where: 'Facebook post', color: '#1F5FC4'},
  wa: {tag: 'WA', name: 'WhatsApp', where: 'WhatsApp chat', color: '#0F7A4A'},
};
const CAKES: Record<Cake, {name: string; price: number}> = {
  berry: {name: 'Raspberry cloud', price: 68},
  citrus: {name: 'Lemon and thyme', price: 62},
  choc: {name: 'Midnight chocolate', price: 74},
};
const CAKE_IDS: Cake[] = ['berry', 'citrus', 'choc'];
const DEPOSIT = 20;

interface Booking {
  id: string;
  name: string;
  channel: Channel;
  cake: Cake;
  serves: 8 | 16;
  day: number;
  time: string;
  allergies: string[];
  note: string;
  isConfirmed: boolean;
}
const DAYS = [
  {short: 'Mon', date: 28, long: 'Today'},
  {short: 'Tue', date: 29, long: 'Tuesday'},
  {short: 'Wed', date: 30, long: 'Wednesday'},
  {short: 'Thu', date: 31, long: 'Thursday'},
  {short: 'Sat', date: 2, long: 'Saturday'},
];
const OVEN = 6;
const FREE_TIMES = ['4:30 pm', '5:15 pm', '6:00 pm', '6:30 pm'];
const ALLERGIES = ['Nuts', 'Dairy', 'Gluten', 'Egg'];
const FIRST_BOOKINGS: Booking[] = [
  {id: 'b1', name: 'Teo Lindqvist', channel: 'wa', cake: 'choc', serves: 16, day: 0, time: '10:30 am', allergies: [], note: 'He is picking up for his mother. Write “Birgit, 70” on it.', isConfirmed: true},
  {id: 'b2', name: 'Priya Raman', channel: 'ig', cake: 'berry', serves: 8, day: 0, time: '1:00 pm', allergies: ['Nuts'], note: 'Her son carries an EpiPen. No almond flour in the room.', isConfirmed: false},
  {id: 'b3', name: 'Walt Jennings', channel: 'fb', cake: 'citrus', serves: 8, day: 0, time: '3:45 pm', allergies: ['Dairy', 'Egg'], note: 'Oat butter is fine. He asked twice.', isConfirmed: false},
  {id: 'b4', name: 'Amara Obi', channel: 'wa', cake: 'berry', serves: 16, day: 1, time: '9:00 am', allergies: [], note: 'Tasting for the wedding. Four small slices.', isConfirmed: true},
  {id: 'b5', name: 'Jo Castellan', channel: 'ig', cake: 'choc', serves: 16, day: 3, time: '11:00 am', allergies: ['Gluten'], note: 'New Year’s Eve. Sparkler on top.', isConfirmed: true},
  {id: 'b6', name: 'Sam Whitlock', channel: 'fb', cake: 'choc', serves: 8, day: 3, time: '12:30 pm', allergies: [], note: '', isConfirmed: false},
  {id: 'b7', name: 'The library', channel: 'fb', cake: 'citrus', serves: 16, day: 3, time: '2:00 pm', allergies: ['Nuts'], note: 'For the staff room.', isConfirmed: true},
];
const totalOf = (b: Booking) => CAKES[b.cake].price + (b.serves === 16 ? 34 : 0);
const firstName = (name: string) => name.trim().split(' ')[0];

type Kind = 'cash' | 'card' | 'supplies';
const KINDS: Record<Kind, {name: string; paint: string}> = {
  cash: {name: 'Cash', paint: 'var(--ph-cash)'},
  card: {name: 'Card', paint: 'var(--ph-card)'},
  supplies: {name: 'Supplies', paint: 'var(--ph-supply)'},
};
const KIND_IDS: Kind[] = ['cash', 'card', 'supplies'];
interface Entry {
  id: string;
  day: number;
  kind: Kind;
  amount: number;
  note: string;
}
/** Day, cash, card, supplies, what the supplies were. */
const MONTH: [number, number, number, number, string][] = [
  [1, 62, 136, 84, 'Flour, 50 pounds'], [3, 0, 204, 0, ''], [4, 96, 170, 38, 'Lemons and thyme'], [5, 124, 310, 0, ''], [8, 40, 142, 112, 'Butter'],
  [10, 0, 238, 0, ''], [11, 88, 176, 26, 'Cake boxes'], [12, 150, 356, 0, ''], [15, 62, 148, 64, 'Raspberries'], [17, 74, 268, 0, ''],
  [18, 136, 290, 91, 'Dark chocolate'], [19, 210, 402, 0, ''], [22, 124, 344, 58, 'Eggs and cream'], [23, 248, 486, 0, ''], [24, 186, 298, 33, 'Ribbon and candles'], [28, 0, 108, 0, ''],
];
const FIRST_ENTRIES: Entry[] = MONTH.flatMap(([day, cash, card, supplies, note]) =>
  [
    {id: \`\${day}-cash\`, day, kind: 'cash' as Kind, amount: cash, note: 'Counter sales'},
    {id: \`\${day}-card\`, day, kind: 'card' as Kind, amount: card, note: 'Orders and deposits'},
    {id: \`\${day}-supplies\`, day, kind: 'supplies' as Kind, amount: supplies, note},
  ].filter(e => e.amount > 0),
);
const sumOf = (entries: Entry[], kind: Kind, day?: number) => entries.filter(e => e.kind === kind && (day === undefined || e.day === day)).reduce((sum, e) => sum + e.amount, 0);
const dollars = (n: number) => \`\${n < 0 ? '−' : ''}$\${Math.abs(n).toLocaleString('en-US', {maximumFractionDigits: 2})}\`;

type FolderId = 'quotes' | 'contracts' | 'invoices' | 'permits' | 'photos' | 'tax';
const FOLDERS: {id: FolderId; name: string; color: string}[] = [
  {id: 'quotes', name: 'Quotes', color: '#F2A93B'},
  {id: 'contracts', name: 'Contracts', color: '#E2608A'},
  {id: 'invoices', name: 'Invoices', color: '#5B8DE0'},
  {id: 'permits', name: 'Permits', color: '#4FA886'},
  {id: 'photos', name: 'Job Photos', color: '#9B77D1'},
  {id: 'tax', name: 'Q4 Taxes', color: '#D9704A'},
];
const folderName = (id: FolderId) => FOLDERS.find(f => f.id === id)?.name ?? '';

interface Version {
  date: string;
  change: string;
  lines: [string, string][];
}
interface FileItem {
  id: string;
  name: string;
  folders: FolderId[];
  versions: Version[];
  photo?: Cake;
}
const FIRST_FILES: FileItem[] = [
  {
    id: 'obi-quote',
    name: 'Obi wedding quote',
    folders: ['quotes', 'contracts'],
    versions: [
      {date: 'Dec 9', change: 'First quote, two tiers', lines: [['Two tiers, raspberry', '$480'], ['Delivery to the barn', '$60'], ['Total', '$540']]},
      {date: 'Dec 14', change: 'Amara asked for a third tier', lines: [['Three tiers, raspberry', '$690'], ['Delivery to the barn', '$60'], ['Total', '$750']]},
      {date: 'Dec 21', change: 'Took the delivery fee off', lines: [['Three tiers, raspberry', '$690'], ['Delivery to the barn', 'On us'], ['Total', '$690']]},
    ],
  },
  {
    id: 'obi-contract',
    name: 'Obi wedding contract',
    folders: ['contracts'],
    versions: [
      {date: 'Dec 15', change: 'Sent to Amara', lines: [['Date', 'May 22, 2027'], ['Deposit', '$200'], ['Signed', 'Not yet']]},
      {date: 'Dec 22', change: 'Signed by both', lines: [['Date', 'May 22, 2027'], ['Deposit', '$200, paid'], ['Signed', 'A. Obi, P. Ruiz']]},
    ],
  },
  {id: 'inv-146', name: 'Invoice 146, Lindqvist', folders: ['invoices', 'tax'], versions: [{date: 'Dec 27', change: 'Sent on WhatsApp', lines: [['Midnight chocolate, serves 16', '$108'], ['Deposit', '−$20'], ['Due at pickup', '$88']]}]},
  {id: 'inv-145', name: 'Invoice 145, library', folders: ['invoices', 'tax'], versions: [{date: 'Dec 23', change: 'Sent by email', lines: [['Lemon and thyme, serves 16', '$96'], ['Deposit', '−$20'], ['Due at pickup', '$76']]}]},
  {
    id: 'permit',
    name: 'Home kitchen permit',
    folders: ['permits', 'tax'],
    versions: [
      {date: 'Jan 2025', change: 'First permit', lines: [['County', 'Benton'], ['Good until', 'Dec 31, 2025'], ['Fee', '$110']]},
      {date: 'Jan 2026', change: 'Renewed', lines: [['County', 'Benton'], ['Good until', 'Dec 31, 2026'], ['Fee', '$125']]},
      {date: 'Dec 18', change: 'Renewed early for 2027', lines: [['County', 'Benton'], ['Good until', 'Dec 31, 2027'], ['Fee', '$125']]},
    ],
  },
  {id: 'handler', name: 'Food handler card', folders: ['permits'], versions: [{date: 'Mar 3', change: 'Passed, 38 of 40', lines: [['Name', 'Paloma Ruiz'], ['Good until', 'Mar 3, 2029']]}]},
  {id: 'ph-obi', name: 'Obi tasting cake', folders: ['photos', 'quotes'], photo: 'berry', versions: [{date: 'Dec 12', change: 'Taken by the window', lines: []}]},
  {id: 'ph-lib', name: 'Library lemon cake', folders: ['photos'], photo: 'citrus', versions: [{date: 'Dec 5', change: 'Before the crack', lines: []}]},
  {id: 'ph-nye', name: 'Last New Year’s Eve', folders: ['photos'], photo: 'choc', versions: [{date: 'Dec 31, 2025', change: 'With the sparkler', lines: []}]},
  {id: 'rec-choc', name: 'Receipt, dark chocolate', folders: ['tax'], versions: [{date: 'Dec 18', change: 'Photo of the receipt', lines: [['Dark chocolate', '$91'], ['Paid', 'Card']]}]},
];

// ============= THEME =============

const HUMAN = '"Gill Sans Nova", "Gill Sans", "Gill Sans MT", Cabin, "Trebuchet MS", system-ui, sans-serif';

const theme = {
  '--font-family-body': HUMAN,
  '--color-accent': 'light-dark(#B01550, #FF9DBC)',
  '--color-text-accent': 'light-dark(#B01550, #FFAFC8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0419)',
  '--color-accent-muted': 'light-dark(rgba(176, 21, 80, 0.1), rgba(255, 157, 188, 0.16))',
  '--color-neutral': 'light-dark(rgba(24, 38, 66, 0.07), rgba(222, 234, 255, 0.11))',
  '--color-background-body': 'light-dark(#E6F0F9, #0C1526)',
  '--color-background-surface': 'light-dark(#FFFFFF, #2B3B58)',
  '--color-background-card': 'light-dark(#FFFFFF, #18243B)',
  '--color-text-primary': 'light-dark(#182642, #EDF3FE)',
  '--color-text-secondary': 'light-dark(#506080, #A9B7D2)',
  '--color-border': 'light-dark(rgba(24, 38, 66, 0.15), rgba(222, 234, 255, 0.16))',
  '--color-track': 'light-dark(rgba(24, 38, 66, 0.26), rgba(222, 234, 255, 0.3))',
  '--size-element-md': '44px',
  '--size-element-lg': '50px',
  '--radius-element': '10px',
  '--text-body-size': '16px',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--ph-cash': 'light-dark(#3D7FC4, #7DB4F0)',
  '--ph-card': 'light-dark(#C93A6E, #FF8DB1)',
  '--ph-supply': 'light-dark(#D08A1E, #F0BC5E)',
  '--ph-alarm': 'light-dark(#B3261E, #FF9A8C)',
  '--ph-alarmbg': 'light-dark(#FDE3DE, #43211F)',
  '--ph-new': 'light-dark(#FFF1F6, #2B1E38)',
  '--ph-in': 'light-dark(#F3F7FC, #111B2F)',
  '--ph-good': 'light-dark(#12704A, #86DDB0)',
} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1099px)';

const arrive = stylex.keyframes({from: {transform: 'translateX(-60px) scale(0.96)', opacity: 0}, to: {transform: 'none', opacity: 1}});

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: HUMAN, fontSize: 17, lineHeight: '25px'},
  wrap: {maxWidth: 1320, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 18}},
  header: {position: 'sticky', top: 0, zIndex: 4, backgroundColor: 'var(--color-background-body)'},
  headerIn: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, height: {default: 76, [PHONE]: 64}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 23, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  num: {minWidth: 22, height: 22, borderRadius: 11, paddingInline: 6, boxSizing: 'border-box', display: 'inline-grid', placeItems: 'center', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 14, lineHeight: '22px', fontWeight: 700},
  dateLine: {color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', display: {default: 'block', [PHONE]: 'none'}},
  main: {paddingBlock: {default: '20px 64px', [PHONE]: '8px 110px'}},
  bar: {position: 'fixed', insetInline: 0, bottom: 0, zIndex: 5, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', backgroundColor: 'var(--color-background-card)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlockEnd: 'env(safe-area-inset-bottom)'},
  barItem: {position: 'relative', height: 62, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, fontSize: 14, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  barOn: {color: 'var(--color-text-accent)', fontWeight: 700},
  barNum: {position: 'absolute', top: 5, insetInlineStart: 'calc(50% + 8px)'},

  btn: {paddingInline: 20},
  h1: {margin: 0, fontFamily: HUMAN, fontWeight: 700, fontSize: {default: 54, [PHONE]: 38}, lineHeight: {default: '54px', [PHONE]: '40px'}, letterSpacing: '-0.03em', textWrap: 'balance'},
  h2: {margin: 0, fontFamily: HUMAN, fontWeight: 700, fontSize: 25, lineHeight: '30px', letterSpacing: '-0.015em'},
  h3: {margin: 0, fontFamily: HUMAN, fontWeight: 700, fontSize: 19, lineHeight: '25px'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '23px'},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},
  link: {minHeight: 44, fontWeight: 600, color: 'var(--color-text-accent)', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 4},
  panel: {backgroundColor: 'var(--color-background-card)', borderRadius: 20, padding: {default: 24, [PHONE]: 18}},
  label: {display: 'block', marginBlockEnd: 8, fontWeight: 500, fontSize: 16, color: 'var(--color-text-secondary)'},

  share: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 11fr) 372px minmax(0, 11fr)', [NARROW]: 'minmax(0, 1fr) 372px', [PHONE]: 'minmax(0, 1fr)'}, columnGap: {default: 52, [NARROW]: 32}, rowGap: 36, alignItems: 'start'},
  shareCopy: {display: 'flex', flexDirection: 'column', gap: 22, paddingBlockStart: {default: 20, [PHONE]: 0}},
  picks: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10},
  pick: {borderRadius: 14, overflow: 'hidden', display: 'block', height: {default: 112, [PHONE]: 104}, opacity: {default: 0.72, ':hover': 1}},
  pickArt: {display: 'block', width: '100%', height: '100%'},
  pickOn: {opacity: 1, boxShadow: '0 0 0 3px var(--color-background-body), 0 0 0 6px var(--color-accent)'},
  arrive: {paddingBlockStart: {default: 20, [PHONE]: 0}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  arriveHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBlockEnd: 12},
  list: {display: 'flex', flexDirection: 'column', gap: 8},
  fresh: {animationName: {default: arrive, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '0.5s', animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1.1)', boxShadow: '0 0 0 3px var(--color-accent)'},
  row: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', width: '100%', padding: 14, borderRadius: 16, backgroundColor: 'var(--color-background-card)'},
  rowNew: {backgroundColor: 'var(--ph-new)'},
  rowOn: {boxShadow: 'inset 0 0 0 3px var(--color-accent)'},
  tag: {width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', color: '#FFFFFF', fontWeight: 700, fontSize: 15, lineHeight: 1},
  rowName: {display: 'block', fontWeight: 700, fontSize: 18, lineHeight: '23px'},
  rowEnd: {display: 'flex', flexDirection: 'column', alignItems: 'end', gap: 4, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontWeight: 600, fontSize: 16, lineHeight: '21px'},
  alarm: {display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, paddingInline: 9, borderRadius: 7, backgroundColor: 'var(--ph-alarmbg)', color: 'var(--ph-alarm)', fontWeight: 700, fontSize: 15, lineHeight: 1},
  calm: {color: 'var(--color-text-secondary)', fontWeight: 400},
  good: {color: 'var(--ph-good)', display: 'inline-flex', alignItems: 'center', gap: 4},

  device: {width: '100%', maxWidth: 372, marginInline: 'auto', boxSizing: 'border-box', height: 724, padding: 10, borderRadius: 50, backgroundColor: '#10182A', boxShadow: '0 30px 60px -30px rgba(10, 20, 45, 0.6), 0 0 0 1.5px rgba(160, 185, 225, 0.35)'},
  screen: {position: 'relative', height: '100%', borderRadius: 41, overflow: 'hidden', backgroundColor: '#FFFFFF', color: '#182642', colorScheme: 'light', display: 'flex', flexDirection: 'column'},
  fill: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  storyTop: {position: 'relative', padding: '16px 16px 60px', color: '#FFFFFF', backgroundImage: 'linear-gradient(rgba(16, 14, 32, 0.62), rgba(16, 14, 32, 0))'},
  storyBars: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBlockEnd: 12},
  storyBar: {height: 3, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.45)'},
  storyBarOn: {backgroundColor: '#FFFFFF'},
  who: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, lineHeight: '20px'},
  sticker: {position: 'absolute', insetInline: 20, bottom: 28, padding: 18, borderRadius: 22, backgroundColor: '#FFFFFF', color: '#182642'},
  post: {padding: 16, overflowY: 'auto', flexGrow: 1, backgroundColor: '#FFFFFF'},
  postText: {marginBlock: '12px', color: '#182642', fontSize: 16, lineHeight: '22px'},
  postArt: {display: 'block', width: 'calc(100% + 32px)', height: 306, marginInline: -16},
  postCard: {marginInline: -16, padding: 16, backgroundColor: '#EDF1F7'},
  postFoot: {display: 'flex', justifyContent: 'space-between', paddingBlockStart: 14, color: '#506080', fontSize: 15},
  chatTop: {display: 'flex', alignItems: 'center', gap: 10, padding: '16px 16px 12px', backgroundColor: '#0F6B45', color: '#FFFFFF', fontSize: 17, lineHeight: '21px'},
  chat: {flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 8, padding: 12, backgroundColor: '#EFE9DF', backgroundImage: 'radial-gradient(circle, rgba(15, 107, 69, 0.09) 0 2px, transparent 2.5px)', backgroundSize: '22px 22px', justifyContent: 'end'},
  theirs: {alignSelf: 'end', maxWidth: '80%', padding: '9px 13px', borderRadius: '16px 16px 4px 16px', backgroundColor: '#D3F4D0', fontSize: 16, lineHeight: '22px'},
  ours: {alignSelf: 'start', maxWidth: '86%', padding: '9px 13px', borderRadius: '16px 16px 16px 4px', backgroundColor: '#FFFFFF', fontSize: 16, lineHeight: '22px'},
  chatCard: {padding: 6, width: 280, maxWidth: '100%', boxSizing: 'border-box'},
  chatArt: {display: 'block', width: '100%', height: 210, borderRadius: 11},
  chatCardText: {padding: '10px 8px 6px'},
  cardName: {margin: 0, color: '#182642', fontFamily: HUMAN, fontWeight: 700, fontSize: 22, lineHeight: '27px', letterSpacing: '-0.01em'},
  cardLine: {margin: 0, color: '#43506E', fontSize: 16, lineHeight: '22px'},
  cta: {display: 'grid', placeItems: 'center', width: '100%', minHeight: 48, marginBlockStart: 12, borderRadius: 24, textAlign: 'center', backgroundColor: {default: '#B01550', ':hover': '#960F42'}, color: '#FFFFFF', fontWeight: 700, fontSize: 17},
  sheet: {position: 'absolute', insetInline: 0, bottom: 0, padding: '20px 18px 22px', borderRadius: '26px 26px 0 0', backgroundColor: '#FFFFFF', color: '#182642', boxShadow: '0 -20px 50px rgba(10, 16, 40, 0.35)', display: 'flex', flexDirection: 'column', gap: 14},
  veil: {position: 'absolute', inset: 0, backgroundColor: 'rgba(14, 18, 40, 0.45)'},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 6},
  chipDays: {whiteSpace: 'nowrap', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))'},
  chip: {minHeight: 44, flexGrow: 1, textAlign: 'center', paddingInline: 2, borderRadius: 12, backgroundColor: {default: '#EDF1F7', ':hover': '#DFE7F2'}, color: '#182642', fontSize: 15, fontWeight: 600, lineHeight: '19px'},
  chipOn: {backgroundColor: '#182642', color: '#FFFFFF'},
  chipAlarm: {backgroundColor: '#B3261E', color: '#FFFFFF'},
  small: {display: 'block', marginBlockEnd: 6, color: '#43506E', fontSize: 15, lineHeight: '20px'},
  field: {width: '100%', boxSizing: 'border-box', height: 46, borderWidth: 1, borderStyle: 'solid', borderColor: '#B8C3D6', borderRadius: 12, paddingInline: 13, backgroundColor: '#FFFFFF', color: '#182642', fontFamily: 'inherit', fontSize: 17},

  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 36, [NARROW]: 28}, alignItems: 'start'},
  topLine: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: 16, marginBlockEnd: 24},
  days: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: {default: 10, [PHONE]: 6}, marginBlockEnd: 20},
  day: {borderRadius: 16, padding: {default: 14, [PHONE]: 9}, backgroundColor: 'var(--color-background-card)', lineHeight: '22px'},
  dayOn: {backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)'},
  dayNum: {display: 'block', fontWeight: 700, fontSize: 28, lineHeight: '32px'},
  oven: {display: 'flex', gap: 3, marginBlockStart: 9},
  rack: {flexGrow: 1, height: 8, borderRadius: 3, backgroundColor: 'currentColor', opacity: 0.2},
  rackOn: {opacity: 1},
  ticketWrap: {position: {default: 'sticky', [NARROW]: 'static'}, top: 92},
  ticket: {backgroundColor: 'var(--color-background-card)', borderRadius: '20px 20px 0 0', overflow: 'hidden', paddingBlockEnd: 20, maskImage: 'radial-gradient(circle at 10px 100%, transparent 7px, #000 7.5px)', maskSize: '20px 100%', maskRepeat: 'repeat-x'},
  ticketArt: {display: 'block', width: '100%', height: 220},
  ticketIn: {padding: {default: '20px 24px 24px', [PHONE]: '18px'}, display: 'flex', flexDirection: 'column', gap: 16},
  stop: {display: 'flex', gap: 12, alignItems: 'start', padding: 16, borderRadius: 14, backgroundColor: 'var(--ph-alarmbg)', color: 'var(--ph-alarm)', fontWeight: 600},
  stopBig: {display: 'block', fontSize: 23, lineHeight: '28px', fontWeight: 700},
  facts: {margin: 0, display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 18, rowGap: 8},
  dt: {color: 'var(--color-text-secondary)'},
  dd: {margin: 0, fontWeight: 600},
  reply: {margin: 0, padding: '12px 16px', borderRadius: '16px 16px 16px 4px', backgroundColor: 'var(--ph-in)', fontSize: 16, lineHeight: '23px'},

  kept: {display: 'block', marginBlockStart: 10, fontWeight: 700, fontSize: {default: 92, [PHONE]: 62}, lineHeight: 1, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  sums: {display: 'flex', flexWrap: 'wrap', columnGap: 26, rowGap: 6, marginBlock: '18px 0'},
  sum: {display: 'inline-flex', alignItems: 'center', gap: 8, fontVariantNumeric: 'tabular-nums'},
  dot: {width: 13, height: 13, borderRadius: 4, flexShrink: 0},
  chart: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 18, overflow: 'visible'},
  bar2: {cursor: 'pointer', outlineStyle: 'none', fill: {default: 'transparent', ':hover': 'var(--color-neutral)', ':focus-visible': 'var(--color-accent-muted)'}},
  barPick: {fill: 'var(--color-accent-muted)'},
  table: {width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontVariantNumeric: 'tabular-nums', fontSize: {default: 17, [PHONE]: 15}},
  th: {position: 'sticky', top: 0, backgroundColor: 'var(--color-background-card)', padding: {default: '10px 14px', [PHONE]: '9px 5px'}, textAlign: 'end', fontWeight: 600, color: 'var(--color-text-secondary)', borderBottomWidth: 2, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-text-primary)'},
  td: {padding: {default: '0 14px', [PHONE]: '0 5px'}, height: 44, textAlign: 'end', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  start: {textAlign: 'start'},
  tr: {cursor: 'pointer', backgroundColor: {default: 'transparent', ':hover': 'var(--color-neutral)'}},
  trOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  tf: {position: 'sticky', bottom: 0, height: 52, backgroundColor: 'var(--color-background-card)', fontWeight: 700, borderTopWidth: 2, borderTopStyle: 'solid', borderTopColor: 'var(--color-text-primary)'},
  scroller: {maxHeight: 420, overflowY: 'auto', marginInline: {default: -10, [PHONE]: -6}},
  form: {display: 'flex', flexDirection: 'column', gap: 16},
  entry: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 40, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  dayBtn: {minHeight: 44, width: '100%', whiteSpace: 'nowrap'},

  drawer: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [PHONE]: 'repeat(3, minmax(0, 1fr))'}, gap: {default: 16, [PHONE]: 10}, marginBlockEnd: 28},
  folder: {display: 'block', borderRadius: 14, paddingBlockEnd: 8, textAlign: 'center', transitionProperty: 'transform', transitionDuration: '0.18s', transform: {default: 'none', ':hover': 'translateY(-4px)'}},
  folderOn: {backgroundColor: 'var(--color-background-card)'},
  folderArt: {display: 'block', width: '100%', height: 'auto'},
  folderName: {display: 'block', fontWeight: 700, fontSize: {default: 18, [PHONE]: 16}, lineHeight: '23px'},
  fileRow: {display: 'grid', gridTemplateColumns: '46px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', width: '100%', padding: '10px 12px', borderRadius: 14, minHeight: 66},
  fileOn: {backgroundColor: 'var(--color-accent-muted)'},
  thumb: {display: 'block', width: 46, height: 54, borderRadius: 5},
  dots: {display: 'flex', gap: 4},
  folderDot: {width: 15, height: 12, borderRadius: 3},
  paper: {backgroundColor: '#FFFFFF', color: '#182642', borderRadius: 6, padding: 26, minHeight: 190, boxShadow: '0 1px 0 rgba(24, 38, 66, 0.14), 0 14px 30px -18px rgba(10, 20, 45, 0.6)'},
  paperRow: {display: 'flex', justifyContent: 'space-between', gap: 16, paddingBlock: 9, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: '#DCE3EE', fontVariantNumeric: 'tabular-nums'},
  bigPhoto: {display: 'block', width: '100%', height: 280, borderRadius: 6},
  versions: {display: 'flex', gap: 8, marginBlock: '18px 8px'},
  version: {flexGrow: 1, flexBasis: 0, minHeight: 56, borderRadius: 12, paddingInline: 12, backgroundColor: 'var(--ph-in)', lineHeight: '20px', fontSize: 15},
  versionOn: {backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)'},
  homes: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16, rowGap: 6},
  shareRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 18, paddingBlockStart: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  peek: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 24, padding: '12px 20px', borderRadius: 16, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)', fontWeight: 600},
});

// ============= CAKES =============

const LOOKS: Record<Cake, {wall: string; wall2: string; table: string; side: string; shade: string; top: string; drip: string; plate: string}> = {
  berry: {wall: '#F9C9D6', wall2: '#EE9DB4', table: '#B9476E', side: '#FFF6F0', shade: '#E9C8CC', top: '#FFFFFF', drip: '#C21F56', plate: '#FFE9EE'},
  citrus: {wall: '#BFE0F2', wall2: '#8FC2E0', table: '#3A7CA5', side: '#FFF3C4', shade: '#E8CD7E', top: '#FFFBE6', drip: '#F5B93A', plate: '#F4FAFF'},
  choc: {wall: '#2E2A55', wall2: '#1A1738', table: '#5A3A6E', side: '#6B3B28', shade: '#3E1E14', top: '#7E4A33', drip: '#2A120C', plate: '#F2C96A'},
};

function CakeDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
      <defs>
        {CAKE_IDS.map(id => (
          <g key={id}>
            <radialGradient id={\`ph-wall-\${id}\`} cx="0.5" cy="0.42" r="0.75">
              <stop offset="0" stopColor={LOOKS[id].wall} />
              <stop offset="1" stopColor={LOOKS[id].wall2} />
            </radialGradient>
            <linearGradient id={\`ph-side-\${id}\`} x1="0" x2="1">
              <stop offset="0" stopColor={LOOKS[id].side} />
              <stop offset="0.6" stopColor={LOOKS[id].side} />
              <stop offset="1" stopColor={LOOKS[id].shade} />
            </linearGradient>
          </g>
        ))}
        <radialGradient id="ph-spark">
          <stop offset="0" stopColor="#FFF3C4" />
          <stop offset="1" stopColor="#FFC85A" stopOpacity="0" />
        </radialGradient>
        <filter id="ph-blur" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
    </svg>
  );
}

function Berry({x, y, r = 15}: {x: number; y: number; r?: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <circle r={r} fill="#C21F56" />
      {[[-6, -5], [5, -6], [-7, 5], [6, 5], [0, 0]].map(([dx, dy]) => (
        <circle key={\`\${dx}\${dy}\`} cx={dx} cy={dy} r={r * 0.34} fill="#E2487A" />
      ))}
      <circle cx={-r * 0.3} cy={-r * 0.4} r={r * 0.16} fill="#FFD3E0" />
    </g>
  );
}

function CakePhoto({cake, xstyle, tall, wide}: {cake: Cake; xstyle: stylex.StyleXStyles; tall?: boolean; wide?: boolean}) {
  const look = LOOKS[cake];
  return (
    <svg viewBox={tall ? '0 -170 400 760' : wide ? '-120 96 640 330' : '20 60 360 380'} preserveAspectRatio="xMidYMid slice" role="img" aria-label={\`\${CAKES[cake].name} cake\`} {...stylex.props(xstyle)}>
      <rect x="-300" y="-300" width="1000" height="1200" fill={\`url(#ph-wall-\${cake})\`} />
      <path d="M-300 412 H700 V900 H-300Z" fill={look.table} />
      <path d="M-300 412 H700 V424 H-300Z" fill="#FFFFFF" opacity="0.14" />
      <ellipse cx="216" cy="446" rx="150" ry="17" fill="#120A1C" opacity="0.4" filter="url(#ph-blur)" />
      <path d="M180 392 H220 L228 432 H172Z" fill={look.plate} />
      <ellipse cx="200" cy="434" rx="70" ry="10" fill={look.plate} />
      <ellipse cx="200" cy="386" rx="142" ry="17" fill={look.plate} />
      <ellipse cx="200" cy="392" rx="142" ry="14" fill="#120A1C" opacity="0.14" />
      <path d="M92 222 V368 Q92 384 200 386 Q308 384 308 368 V222Z" fill={\`url(#ph-side-\${cake})\`} />
      <path d="M92 270 Q200 290 308 270 M92 318 Q200 338 308 318" stroke={look.shade} strokeWidth="6" fill="none" opacity="0.8" />
      <ellipse cx="200" cy="222" rx="108" ry="25" fill={look.top} />
      <path d="M92 220 Q92 262 104 262 Q115 262 115 238 Q118 300 130 300 Q142 300 142 250 Q146 268 156 268 Q166 268 166 250 Q170 320 183 320 Q196 320 196 252 Q200 280 211 280 Q222 280 222 250 Q226 304 238 304 Q250 304 250 248 Q254 266 264 266 Q274 266 274 244 Q277 288 288 288 Q308 284 308 220 Q300 196 200 196 Q100 196 92 220Z" fill={look.drip} />
      <path d="M104 220 Q112 204 200 203 Q240 203 262 208" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.45" />
      {cake === 'berry' && (
        <g>
          {[130, 168, 206, 244, 274].map((x, i) => (
            <path key={x} d={\`M\${x - 22} 212 Q\${x - 26} 188 \${x - 6} 180 Q\${x - 6} 166 \${x + 4} 160 Q\${x + 6} 174 \${x + 12} 180 Q\${x + 28} 190 \${x + 20} 212Z\`} fill={i % 2 ? '#FFFFFF' : '#FFEAF0'} />
          ))}
          <Berry x={150} y={186} />
          <Berry x={188} y={174} r={18} />
          <Berry x={226} y={184} />
          <Berry x={206} y={204} r={13} />
          <Berry x={262} y={200} r={13} />
          <path d="M170 170 Q150 146 130 150 Q138 172 170 170Z M236 168 Q246 138 270 138 Q266 164 236 168Z" fill="#4E8A4C" />
          <Berry x={76} y={420} />
          <Berry x={334} y={428} r={13} />
        </g>
      )}
      {cake === 'citrus' && (
        <g>
          {[[150, 176, -14], [204, 162, 4], [256, 180, 18]].map(([x, y, turn]) => (
            <g key={x} transform={\`translate(\${x} \${y}) rotate(\${turn})\`}>
              <circle r="36" fill="#F2B02E" />
              <circle r="31" fill="#FFF7D6" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map(a => (
                <path key={a} d="M0 -3 L-9 -26 Q0 -31 9 -26Z" transform={\`rotate(\${a})\`} fill="#FFD84A" />
              ))}
            </g>
          ))}
          <path d="M118 214 Q96 180 104 150 M286 212 Q308 180 300 146" stroke="#4E7F4C" strokeWidth="4" fill="none" strokeLinecap="round" />
          {[[104, 154], [98, 172], [106, 186], [302, 152], [306, 172], [296, 188]].map(([x, y]) => (
            <ellipse key={\`\${x}\${y}\`} cx={x} cy={y} rx="11" ry="5" fill="#6CA45F" transform={\`rotate(\${x < 200 ? -28 : 28} \${x} \${y})\`} />
          ))}
          <path d="M318 392 Q352 380 366 404 Q372 426 344 432 Q318 430 312 410Z" fill="#FFD84A" />
          <path d="M324 398 Q340 390 352 396" stroke="#FFF7D6" strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {cake === 'choc' && (
        <g>
          <circle cx="200" cy="96" r="120" fill="url(#ph-spark)" opacity="0.75" />
          <path d="M200 204 V104" stroke="#C9C3DE" strokeWidth="5" />
          {Array.from({length: 16}, (_, i) => (
            <path key={i} d={\`M0 -9 V\${-26 - ((i * 13) % 26)}\`} transform={\`translate(200 96) rotate(\${i * 22.5})\`} stroke={i % 2 ? '#FFE9A6' : '#FFFFFF'} strokeWidth="3.5" strokeLinecap="round" />
          ))}
          <path d="M128 212 L146 158 L172 210Z M228 210 L262 154 L274 210Z" fill="#3E1E14" />
          <path d="M146 158 L156 180 L172 210 H150Z M262 154 L262 186 L274 210 H256Z" fill="#9A5F42" />
          {[[118, 206], [184, 210], [216, 208], [284, 208]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="9" fill="#F2C96A" />
          ))}
          {[[60, 40], [340, 70], [30, 200], [372, 220], [96, -60], [310, -90], [200, -120]].map(([x, y]) => (
            <circle key={\`\${x}\${y}\`} cx={x} cy={y} r="3.5" fill="#F2C96A" />
          ))}
        </g>
      )}
    </svg>
  );
}

// ============= SMALL PIECES =============

function Tag({channel}: {channel: Channel}) {
  const c = CHANNELS[channel];
  return (
    <span role="img" aria-label={\`From \${c.name}\`} title={c.name} style={{backgroundColor: c.color}} {...stylex.props(s.tag)}>
      {c.tag}
    </span>
  );
}

function Alarm({allergies}: {allergies: string[]}) {
  return (
    <span {...stylex.props(s.alarm)}>
      <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
      {allergies.join(', ')}
    </span>
  );
}

function PalomaMark({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{flexShrink: 0, display: 'block'}}>
      <circle cx="20" cy="20" r="20" fill="#B01550" />
      <path d="M9 29 V20 Q20 14 31 20 V29Z" fill="#FFFFFF" />
      <path d="M9 21 Q20 14 31 21 V24 Q28 28 25.500 24 Q22 29 19.500 24 Q16 28 14 24 Q11 27 9 24Z" fill="#FFB3CB" />
      <circle cx="20" cy="12" r="4" fill="#FFFFFF" />
    </svg>
  );
}

function BookingRow({booking, isOn, isFresh, end, onClick}: {booking: Booking; isOn?: boolean; isFresh?: boolean; end: ReactNode; onClick: () => void}) {
  const isNew = !booking.isConfirmed;
  return (
    <button type="button" onClick={onClick} {...stylex.props(s.tap, s.row, isNew && s.rowNew, isOn && s.rowOn, isFresh && s.fresh)}>
      <Tag channel={booking.channel} />
      <span>
        <span {...stylex.props(s.rowName)}>{booking.name}</span>
        <span {...stylex.props(s.quiet)}>
          {CAKES[booking.cake].name}, serves {booking.serves}
        </span>
      </span>
      <span {...stylex.props(s.rowEnd)}>{end}</span>
    </button>
  );
}

// ============= SHARE =============

const CUSTOMERS: Record<Channel, string> = {ig: 'Rosa Lind', fb: 'Dev Kapoor', wa: 'Marcy Oduya'};

interface Card {
  cake: Cake;
  line: string;
}
type NewBooking = Pick<Booking, 'name' | 'channel' | 'cake' | 'serves' | 'day' | 'allergies'>;

/** The same booking form opens inside every preview. */
function BookSheet({channel, card, onClose, onBook}: {channel: Channel; card: Card; onClose: () => void; onBook: (b: NewBooking) => void}) {
  const [name, setName] = useState(CUSTOMERS[channel]);
  const [day, setDay] = useState(0);
  const [serves, setServes] = useState<8 | 16>(8);
  const [allergies, setAllergies] = useState<string[]>(channel === 'ig' ? ['Nuts'] : []);
  const canBook = name.trim().length > 0;
  return (
    <>
      <div onClick={onClose} {...stylex.props(s.veil)} />
      <div role="group" aria-label="Book this cake" {...stylex.props(s.sheet)}>
        <div>
          <h3 {...stylex.props(s.cardName)}>{CAKES[card.cake].name}</h3>
          <p {...stylex.props(s.cardLine)}>\${CAKES[card.cake].price + (serves === 16 ? 34 : 0)}. Pay $20 now and the rest at pickup.</p>
        </div>
        <div>
          <span {...stylex.props(s.small)}>Pick it up</span>
          <div {...stylex.props(s.chips, s.chipDays)}>
            {DAYS.map((d, i) => {
              const isOn = i === day;
              return (
                <button key={d.long} type="button" aria-pressed={isOn} onClick={() => setDay(i)} {...stylex.props(s.tap, s.chip, isOn && s.chipOn)}>
                  {i === 0 ? 'Today' : \`\${d.short} \${d.date}\`}
                </button>
              );
            })}
          </div>
        </div>
        <div {...stylex.props(s.chips)}>
          <button type="button" aria-pressed={serves === 8} onClick={() => setServes(8)} {...stylex.props(s.tap, s.chip, serves === 8 && s.chipOn)}>
            Serves 8
          </button>
          <button type="button" aria-pressed={serves === 16} onClick={() => setServes(16)} {...stylex.props(s.tap, s.chip, serves === 16 && s.chipOn)}>
            Serves 16
          </button>
        </div>
        <div>
          <span {...stylex.props(s.small)}>Any allergies?</span>
          <div {...stylex.props(s.chips)}>
            {ALLERGIES.map(a => {
              const isOn = allergies.includes(a);
              return (
                <button key={a} type="button" aria-pressed={isOn} onClick={() => setAllergies(isOn ? allergies.filter(x => x !== a) : [...allergies, a])} {...stylex.props(s.tap, s.chip, isOn && s.chipAlarm)}>
                  {a}
                </button>
              );
            })}
          </div>
        </div>
        <label>
          <span {...stylex.props(s.small)}>Your name</span>
          <input value={name} onChange={e => setName(e.target.value)} autoComplete="off" {...stylex.props(s.field)} />
        </label>
        <button type="button" disabled={!canBook} onClick={() => onBook({name: name.trim(), channel, cake: card.cake, serves, day, allergies})} {...stylex.props(s.tap, s.cta)} style={{marginTop: 0, opacity: canBook ? 1 : 0.5}}>
          Book it, $20 now
        </button>
      </div>
    </>
  );
}

function PhonePreview({channel, card, last, onBook, onSee}: {channel: Channel; card: Card; last: Booking | null; onBook: (b: NewBooking) => void; onSee: () => void}) {
  const [isOpen, setOpen] = useState(false);
  const cake = CAKES[card.cake];
  const words = (
    <>
      <h3 {...stylex.props(s.cardName)}>
        {cake.name}, \${cake.price}
      </h3>
      <p {...stylex.props(s.cardLine)}>{card.line}</p>
      <button type="button" onClick={() => setOpen(true)} {...stylex.props(s.tap, s.cta)}>
        Book this cake
      </button>
    </>
  );
  return (
    <div {...stylex.props(s.device)}>
      <div {...stylex.props(s.screen)}>
        {channel === 'ig' && (
          <>
            <CakePhoto cake={card.cake} xstyle={s.fill} tall />
            <div {...stylex.props(s.storyTop)}>
              <div {...stylex.props(s.storyBars)}>
                <span {...stylex.props(s.storyBar, s.storyBarOn)} />
                <span {...stylex.props(s.storyBar)} />
                <span {...stylex.props(s.storyBar)} />
              </div>
              <div {...stylex.props(s.who)}>
                <PalomaMark size={36} />
                <strong>palomas.cakes</strong>
                <span>2h</span>
              </div>
            </div>
            <div {...stylex.props(s.sticker)}>{words}</div>
          </>
        )}
        {channel === 'fb' && (
          <div {...stylex.props(s.post)}>
            <div {...stylex.props(s.who)}>
              <PalomaMark size={44} />
              <span>
                <strong>Paloma’s Cakes</strong>
                <br />
                <span style={{color: '#506080'}}>2 hours ago</span>
              </span>
            </div>
            <p {...stylex.props(s.postText)}>The oven is free this week and so am I. Book below and I will start on it tonight.</p>
            <CakePhoto cake={card.cake} xstyle={s.postArt} />
            <div {...stylex.props(s.postCard)}>{words}</div>
            <div {...stylex.props(s.postFoot)}>
              <span>84 people like this</span>
              <span>12 comments</span>
            </div>
          </div>
        )}
        {channel === 'wa' && (
          <>
            <div {...stylex.props(s.chatTop)}>
              <PalomaMark size={40} />
              <span>
                <strong>Paloma’s Cakes</strong>
                <br />
                <span style={{fontSize: 15}}>online</span>
              </span>
            </div>
            <div {...stylex.props(s.chat)}>
              <span {...stylex.props(s.theirs)}>Hi! Do you have anything for this week?</span>
              <span {...stylex.props(s.ours)}>I do. This one is my favorite.</span>
              <div {...stylex.props(s.ours, s.chatCard)}>
                <CakePhoto cake={card.cake} xstyle={s.chatArt} />
                <div {...stylex.props(s.chatCardText)}>{words}</div>
              </div>
            </div>
          </>
        )}
        {isOpen && !last && (
          <BookSheet
            channel={channel}
            card={card}
            onClose={() => setOpen(false)}
            onBook={b => {
              onBook(b);
              setOpen(false);
            }}
          />
        )}
        {last && (
          <>
            <div {...stylex.props(s.veil)} />
            <div role="status" {...stylex.props(s.sheet)}>
              <div>
                <h3 {...stylex.props(s.cardName)}>Thank you, {firstName(last.name)}</h3>
                <p {...stylex.props(s.cardLine)}>
                  {last.day === 0 ? 'Today' : \`\${DAYS[last.day].short} \${DAYS[last.day].date}\`} at {last.time}. Paloma has your order{last.allergies.length ? \` and knows about the \${last.allergies.join(' and ').toLowerCase()}\` : ''}.
                </p>
              </div>
              <button type="button" onClick={onSee} {...stylex.props(s.tap, s.cta)} style={{marginTop: 0}}>
                See it as Paloma
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ShareView({card, setCard, bookings, freshId, onBook, onOpen}: {card: Card; setCard: (c: Card) => void; bookings: Booking[]; freshId: string | null; onBook: (b: NewBooking) => Booking; onOpen: (id: string) => void}) {
  const [channel, setChannel] = useState<Channel>('ig');
  const [last, setLast] = useState<Booking | null>(null);
  const waiting = bookings.filter(b => !b.isConfirmed).length;
  return (
    <div {...stylex.props(s.share)}>
      <div {...stylex.props(s.shareCopy)}>
        <h1 {...stylex.props(s.h1)}>Post it once. Every booking comes here.</h1>
        <div>
          <span {...stylex.props(s.label)}>This week’s cake</span>
          <div {...stylex.props(s.picks)}>
            {CAKE_IDS.map(id => {
              const isOn = card.cake === id;
              return (
                <button key={id} type="button" aria-pressed={isOn} aria-label={CAKES[id].name} onClick={() => setCard({...card, cake: id})} {...stylex.props(s.tap, s.pick, isOn && s.pickOn)}>
                  <CakePhoto cake={id} xstyle={s.pickArt} />
                </button>
              );
            })}
          </div>
        </div>
        <TextInput label="What the card says" size="lg" value={card.line} onChange={line => setCard({...card, line})} />
        <div>
          <span {...stylex.props(s.label)}>See it as a customer</span>
          <SegmentedControl
            label="Preview"
            layout="fill"
            value={channel}
            onChange={value => {
              setChannel(value as Channel);
              setLast(null);
            }}>
            <SegmentedControlItem value="ig" label="Instagram" />
            <SegmentedControlItem value="fb" label="Facebook" />
            <SegmentedControlItem value="wa" label="WhatsApp" />
          </SegmentedControl>
        </div>
      </div>
      <PhonePreview key={channel} channel={channel} card={card} last={last} onBook={b => setLast(onBook(b))} onSee={() => last && onOpen(last.id)} />
      <section aria-label="Bookings" {...stylex.props(s.arrive)}>
        <div {...stylex.props(s.arriveHead)}>
          <h2 {...stylex.props(s.h2)}>Just in</h2>
          <span aria-live="polite" {...stylex.props(s.quiet)}>
            {waiting} to confirm
          </span>
        </div>
        <div {...stylex.props(s.list)}>
          {bookings.slice(0, 6).map(b => (
            <BookingRow
              key={b.id}
              booking={b}
              isFresh={b.id === freshId}
              onClick={() => onOpen(b.id)}
              end={
                <>
                  <span>{b.day === 0 ? b.time : \`\${DAYS[b.day].short} \${DAYS[b.day].date}\`}</span>
                  {b.allergies.length > 0 && <Alarm allergies={b.allergies} />}
                </>
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}

// ============= TODAY =============

const minutes = (time: string) => {
  const [clock, half] = time.split(' ');
  const [h, m] = clock.split(':').map(Number);
  return ((h % 12) + (half === 'pm' ? 12 : 0)) * 60 + m;
};

function TodayView({bookings, day, setDay, pickedId, setPickedId, onConfirm, goBooks, goFolders}: {bookings: Booking[]; day: number; setDay: (d: number) => void; pickedId: string; setPickedId: (id: string) => void; onConfirm: (b: Booking) => void; goBooks: () => void; goFolders: () => void}) {
  const ticketRef = useRef<HTMLDivElement>(null);
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const list = bookings.filter(b => b.day === day).sort((a, b) => minutes(a.time) - minutes(b.time));
  const picked = list.find(b => b.id === pickedId) ?? list[0];
  const flagged = list.filter(b => b.allergies.length > 0).length;
  const open = (id: string) => {
    setPickedId(id);
    if (isNarrow) window.setTimeout(() => ticketRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'}), 30);
  };
  return (
    <>
      <div {...stylex.props(s.topLine)}>
        <div>
          <h1 {...stylex.props(s.h1)}>{list.length === 0 ? 'Nothing to bake' : \`\${list.length} \${list.length === 1 ? 'cake' : 'cakes'} \${day === 0 ? 'today' : \`on \${DAYS[day].long}\`}\`}</h1>
          <p {...stylex.props(s.quiet)} style={{marginTop: 10}}>
            {flagged === 0 ? 'No allergies to watch for.' : \`\${flagged} with an allergy. Bake \${flagged === 1 ? 'that one' : 'those'} first, on a clean board.\`}
          </p>
        </div>
      </div>
      <div role="group" aria-label="Day" {...stylex.props(s.days)}>
        {DAYS.map((d, i) => {
          const isOn = i === day;
          const count = bookings.filter(b => b.day === i).length;
          return (
            <button key={d.long} type="button" aria-pressed={isOn} aria-label={\`\${d.long}, \${count} of \${OVEN} oven slots taken\`} onClick={() => setDay(i)} {...stylex.props(s.tap, s.day, isOn && s.dayOn)}>
              {d.short}
              <span {...stylex.props(s.dayNum)}>{d.date}</span>
              <span {...stylex.props(s.oven)}>
                {Array.from({length: OVEN}, (_, n) => (
                  <Rack key={n} isOn={n < count} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.two)}>
        <div {...stylex.props(s.list)}>
          {list.map(b => (
            <BookingRow
              key={b.id}
              booking={b}
              isOn={picked !== undefined && b.id === picked.id}
              onClick={() => open(b.id)}
              end={
                <>
                  <span>{b.time}</span>
                  {b.allergies.length > 0 ? (
                    <Alarm allergies={b.allergies} />
                  ) : b.isConfirmed ? (
                    <span {...stylex.props(s.good)}>
                      <Icon icon={CheckIcon} size="sm" color="inherit" />
                      Confirmed
                    </span>
                  ) : (
                    <span {...stylex.props(s.calm)}>To confirm</span>
                  )}
                </>
              }
            />
          ))}
        </div>
        {picked && (
          <div ref={ticketRef} style={{scrollMarginTop: 84}} {...stylex.props(s.ticketWrap)}>
            <article {...stylex.props(s.ticket)}>
              <CakePhoto cake={picked.cake} xstyle={s.ticketArt} wide />
              <div {...stylex.props(s.ticketIn)}>
                <div>
                  <h2 {...stylex.props(s.h2)}>
                    {picked.name}, {picked.time}
                  </h2>
                  <p {...stylex.props(s.quiet)}>
                    Booked from the {CHANNELS[picked.channel].where}
                  </p>
                </div>
                {picked.allergies.length > 0 && (
                  <div {...stylex.props(s.stop)}>
                    <Icon icon={TriangleAlertIcon} size="lg" color="inherit" />
                    <span>
                      <span {...stylex.props(s.stopBig)}>No {picked.allergies.join(', no ').toLowerCase()}</span>
                      {picked.note || 'They marked this when they booked.'}
                    </span>
                  </div>
                )}
                <dl {...stylex.props(s.facts)}>
                  <dt {...stylex.props(s.dt)}>Cake</dt>
                  <dd {...stylex.props(s.dd)}>
                    {CAKES[picked.cake].name}, serves {picked.serves}
                  </dd>
                  <dt {...stylex.props(s.dt)}>Total</dt>
                  <dd {...stylex.props(s.dd)}>
                    {dollars(totalOf(picked))}, with {dollars(DEPOSIT)} paid
                  </dd>
                  {picked.allergies.length === 0 && picked.note && (
                    <>
                      <dt {...stylex.props(s.dt)}>Note</dt>
                      <dd {...stylex.props(s.dd)}>{picked.note}</dd>
                    </>
                  )}
                </dl>
                <p {...stylex.props(s.reply)}>
                  {picked.isConfirmed ? 'Sent' : 'They will get'} on {CHANNELS[picked.channel].name}: “Hi {firstName(picked.name)}, your cake will be ready {day === 0 ? 'today' : DAYS[day].long} at {picked.time}. Side door, please.”
                </p>
                {picked.isConfirmed ? (
                  <div role="status">
                    <p {...stylex.props(s.good)} style={{margin: 0, fontWeight: 700}}>
                      <Icon icon={CheckIcon} size="md" color="inherit" />
                      Confirmed
                    </p>
                    <p {...stylex.props(s.quiet)}>The deposit is in Books, and the invoice is in Invoices and Q4 Taxes.</p>
                    <div style={{display: 'flex', gap: 20}}>
                      <button type="button" onClick={goBooks} {...stylex.props(s.tap, s.link)}>
                        Open Books
                      </button>
                      <button type="button" onClick={goFolders} {...stylex.props(s.tap, s.link)}>
                        Open the invoice
                      </button>
                    </div>
                  </div>
                ) : (
                  <Button variant="primary" size="lg" width="100%" label={\`Confirm \${firstName(picked.name)}\`} onClick={() => onConfirm(picked)} />
                )}
              </div>
            </article>
          </div>
        )}
      </div>
    </>
  );
}

function Rack({isOn}: {isOn: boolean}) {
  return <span {...stylex.props(s.rack, isOn && s.rackOn)} />;
}

// ============= BOOKS =============

function BooksView({entries, onLog}: {entries: Entry[]; onLog: (e: Omit<Entry, 'id'>) => void}) {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [day, setDay] = useState(28);
  const [kind, setKind] = useState<Kind>('cash');
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [said, setSaid] = useState('');
  const cash = sumOf(entries, 'cash');
  const card = sumOf(entries, 'card');
  const supplies = sumOf(entries, 'supplies');
  const kept = cash + card - supplies;
  const usedDays = [...new Set(entries.map(e => e.day))].sort((a, b) => b - a);
  const dayEntries = entries.filter(e => e.day === day);
  const canLog = amount !== null && amount > 0;
  const log = () => {
    if (amount === null || amount <= 0) return;
    onLog({day, kind, amount, note: note.trim() || (kind === 'supplies' ? 'Supplies' : kind === 'cash' ? 'Counter sale' : 'Card sale')});
    setSaid(kind === 'supplies' ? \`Logged. The receipt is in Q4 Taxes, and December drops by \${dollars(amount)}.\` : \`Logged. December is up \${dollars(amount)}.\`);
    setAmount(null);
    setNote('');
  };
  const scale = 118 / 760;
  return (
    <div {...stylex.props(s.two)}>
      <div>
        <h1 {...stylex.props(s.h2)}>Kept in December</h1>
        <span aria-live="polite" {...stylex.props(s.kept)}>
          {dollars(kept)}
        </span>
        <div {...stylex.props(s.sums)}>
          {KIND_IDS.map(k => (
            <span key={k} {...stylex.props(s.sum)}>
              <span style={{backgroundColor: KINDS[k].paint}} {...stylex.props(s.dot)} />
              {KINDS[k].name} <strong>{dollars(k === 'cash' ? cash : k === 'card' ? card : supplies)}</strong>
            </span>
          ))}
        </div>
        <svg viewBox="0 0 744 208" role="group" aria-label="Sales and supplies for each day in December. Choose a day." {...stylex.props(s.chart)}>
          {Array.from({length: 31}, (_, i) => {
            const d = i + 1;
            const c = sumOf(entries, 'cash', d) * scale;
            const k = sumOf(entries, 'card', d) * scale;
            const out = sumOf(entries, 'supplies', d) * scale;
            const isOn = d === day;
            const isAhead = d > 28;
            return (
              <g key={d}>
                {!isAhead && (
                  <rect
                    x={i * 24}
                    y="0"
                    width="24"
                    height="208"
                    rx="7"
                    role="button"
                    tabIndex={0}
                    aria-label={\`December \${d}\`}
                    aria-pressed={isOn}
                    onClick={() => setDay(d)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDay(d);
                      }
                    }}
                    {...stylex.props(s.bar2, isOn && s.barPick)}
                  />
                )}
                <g pointerEvents="none">
                  <rect x={i * 24 + 4} y={128 - k} width="16" height={k} rx="3" fill="var(--ph-card)" />
                  <rect x={i * 24 + 4} y={128 - k - c - (c > 0 && k > 0 ? 2 : 0)} width="16" height={c} rx="3" fill="var(--ph-cash)" />
                  <rect x={i * 24 + 4} y={133} width="16" height={out} rx="3" fill="var(--ph-supply)" />
                  {(d === 1 || d % 7 === 0) && (
                    <text x={i * 24 + 12} y="202" textAnchor="middle" fontSize={isPhone ? 30 : 15} fill="var(--color-text-secondary)">
                      {d}
                    </text>
                  )}
                </g>
              </g>
            );
          })}
          <path d="M0 130.500 H744" stroke="var(--color-text-primary)" strokeWidth="1.500" pointerEvents="none" />
        </svg>
        <div {...stylex.props(s.panel)} style={{marginTop: 24, paddingTop: 0, paddingBottom: 0}}>
          <div {...stylex.props(s.scroller)}>
            <table {...stylex.props(s.table)}>
              <thead>
                <tr>
                  <th scope="col" {...stylex.props(s.th, s.start)}>
                    Day
                  </th>
                  {KIND_IDS.map(k => (
                    <th key={k} scope="col" {...stylex.props(s.th)}>
                      {KINDS[k].name}
                    </th>
                  ))}
                  <th scope="col" {...stylex.props(s.th)}>
                    Kept
                  </th>
                </tr>
              </thead>
              <tbody>
                {usedDays.map(d => (
                  <BookRow key={d} day={d} isOn={d === day} entries={entries} onPick={() => setDay(d)} />
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td {...stylex.props(s.td, s.tf, s.start)}>Total</td>
                  <td {...stylex.props(s.td, s.tf)}>{dollars(cash)}</td>
                  <td {...stylex.props(s.td, s.tf)}>{dollars(card)}</td>
                  <td {...stylex.props(s.td, s.tf)}>{dollars(supplies)}</td>
                  <td {...stylex.props(s.td, s.tf)}>{dollars(kept)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.panel, s.ticketWrap)}>
        <h2 {...stylex.props(s.h2)}>{day === 28 ? 'Today, December 28' : \`December \${day}\`}</h2>
        <div style={{marginTop: 10, marginBottom: 22}}>
          {dayEntries.length === 0 && <p {...stylex.props(s.quiet)}>Nothing written down for this day.</p>}
          {dayEntries.map(e => (
            <div key={e.id} {...stylex.props(s.entry)}>
              <span {...stylex.props(s.sum)}>
                <span style={{backgroundColor: KINDS[e.kind].paint}} {...stylex.props(s.dot)} />
                {e.note}
              </span>
              <strong>
                {e.kind === 'supplies' ? '−' : ''}
                {dollars(e.amount)}
              </strong>
            </div>
          ))}
        </div>
        <div {...stylex.props(s.form)}>
          <SegmentedControl label="What kind" layout="fill" value={kind} onChange={value => setKind(value as Kind)}>
            {KIND_IDS.map(k => (
              <SegmentedControlItem key={k} value={k} label={KINDS[k].name} />
            ))}
          </SegmentedControl>
          <NumberInput label="Amount in dollars" size="lg" min={0} value={amount} onChange={setAmount} hasClear hasNumberSteppers={false} onEnter={log} />
          <TextInput label={kind === 'supplies' ? 'What did you buy?' : 'What was it?'} size="lg" isOptional value={note} onChange={setNote} onEnter={log} placeholder={kind === 'supplies' ? 'Butter, boxes, candles' : 'Two slices and a coffee'} />
          <Button variant="primary" size="lg" width="100%" label={canLog ? \`Log \${dollars(amount ?? 0)}\` : 'Log it'} isDisabled={!canLog} onClick={log} />
          <p role="status" {...stylex.props(s.quiet)}>
            {said}
          </p>
        </div>
      </div>
    </div>
  );
}

function BookRow({day, isOn, entries, onPick}: {day: number; isOn: boolean; entries: Entry[]; onPick: () => void}) {
  const cash = sumOf(entries, 'cash', day);
  const card = sumOf(entries, 'card', day);
  const supplies = sumOf(entries, 'supplies', day);
  const cell = (n: number) => (n === 0 ? <span {...stylex.props(s.calm)}>0</span> : dollars(n));
  return (
    <tr onClick={onPick} {...stylex.props(s.tr, isOn && s.trOn)}>
      <th scope="row" {...stylex.props(s.td, s.start)} style={{fontWeight: 'inherit'}}>
        <button type="button" onClick={onPick} {...stylex.props(s.tap, s.dayBtn)}>
          Dec {day}
        </button>
      </th>
      <td {...stylex.props(s.td)}>{cell(cash)}</td>
      <td {...stylex.props(s.td)}>{cell(card)}</td>
      <td {...stylex.props(s.td)}>{cell(supplies)}</td>
      <td {...stylex.props(s.td)}>{dollars(cash + card - supplies)}</td>
    </tr>
  );
}

// ============= FOLDERS =============

function FolderPicture({color, count, isShared}: {color: string; count: number; isShared: boolean}) {
  const sheets = Math.min(count, 4);
  return (
    <svg viewBox="0 0 200 150" aria-hidden="true" {...stylex.props(s.folderArt)}>
      <path d="M24 44 Q24 32 36 32 H78 Q84 32 88 37 L94 45 H164 Q176 45 176 57 V120 H24Z" fill={color} style={{filter: 'brightness(0.78)'}} />
      {Array.from({length: sheets}, (_, i) => (
        <g key={i} transform={\`translate(100 90) rotate(\${(i - (sheets - 1) / 2) * 6}) translate(-56 \${-68 + i * 5})\`}>
          <rect width="112" height="86" rx="4" fill="#FFFFFF" stroke="#182642" strokeOpacity="0.12" strokeWidth="1.500" />
          <path d="M14 16 H70 M14 28 H96" stroke={color} strokeWidth="4" strokeLinecap="round" opacity="0.6" />
        </g>
      ))}
      <path d="M16 74 Q14 62 26 62 H174 Q186 62 184 74 L178 126 Q176 136 166 136 H34 Q24 136 22 126Z" fill={color} />
      <path d="M26 62 H174 Q186 62 184 74 L183 80 Q183 70 174 70 H26 Q17 70 17 80 L16 74 Q14 62 26 62Z" fill="#FFFFFF" opacity="0.3" />
      <text x="100" y="111" textAnchor="middle" fontSize="30" fontWeight="700" fill="#FFFFFF">
        {count}
      </text>
      {isShared && (
        <g transform="translate(166 58)">
          <circle r="17" fill="#182642" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M-9 0 Q0 -9 9 0 Q0 9 -9 0Z" fill="none" stroke="#FFFFFF" strokeWidth="2.400" />
          <circle r="2.800" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
}

function FoldersView({files, setFiles, folderId, setFolderId, fileId, setFileId}: {files: FileItem[]; setFiles: (f: FileItem[]) => void; folderId: FolderId; setFolderId: (id: FolderId) => void; fileId: string; setFileId: (id: string) => void}) {
  const [shared, setShared] = useState<FolderId[]>(['tax']);
  const [isPeeking, setPeeking] = useState(false);
  const [versionAt, setVersionAt] = useState<number | null>(null);
  const folders = isPeeking ? FOLDERS.filter(f => shared.includes(f.id)) : FOLDERS;
  const inside = files.filter(f => f.folders.includes(folderId));
  const file = inside.find(f => f.id === fileId) ?? inside[0];
  const at = file ? Math.min(versionAt ?? file.versions.length - 1, file.versions.length - 1) : 0;
  const version = file?.versions[at];
  const isOld = file !== undefined && at < file.versions.length - 1;
  const isShared = shared.includes(folderId);
  const others = file ? file.folders.length - 1 : 0;
  const pickFolder = (id: FolderId) => {
    setFolderId(id);
    setVersionAt(null);
  };
  const toggleHome = (id: FolderId) => {
    if (!file) return;
    const next = file.folders.includes(id) ? file.folders.filter(x => x !== id) : [...file.folders, id];
    if (next.length === 0) return;
    setFiles(files.map(f => (f.id === file.id ? {...f, folders: next} : f)));
    if (!next.includes(folderId)) setFolderId(next[0]);
    setFileId(file.id);
  };
  const restore = () => {
    if (!file || !version) return;
    setFiles(files.map(f => (f.id === file.id ? {...f, versions: [...f.versions, {...version, date: 'Dec 28', change: \`Back to version \${at + 1}\`}]} : f)));
    setVersionAt(null);
  };
  return (
    <>
      <div {...stylex.props(s.topLine)}>
        <div>
          <h1 {...stylex.props(s.h1)}>{isPeeking ? 'What Paul can see' : 'Every paper has a home. Some have two.'}</h1>
        </div>
        {!isPeeking && (
          <Button
            variant="secondary"
            xstyle={s.btn}
            label="See it as our accountant"
            isDisabled={shared.length === 0}
            icon={<Icon icon={EyeIcon} size="sm" color="inherit" />}
            onClick={() => {
              setPeeking(true);
              if (!shared.includes(folderId)) pickFolder(shared[0]);
            }}
          />
        )}
      </div>
      {isPeeking && (
        <div role="status" {...stylex.props(s.peek)}>
          <span>Paul can read and download {shared.length === 1 ? 'this folder' : \`these \${shared.length} folders\`}. He cannot change anything.</span>
          <button type="button" onClick={() => setPeeking(false)} {...stylex.props(s.tap)} style={{minHeight: 44, fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 4}}>
            Back to being Paloma
          </button>
        </div>
      )}
      <div role="group" aria-label="Folders" {...stylex.props(s.drawer)}>
        {folders.map(f => {
          const isOn = f.id === folderId;
          return (
            <button key={f.id} type="button" aria-pressed={isOn} onClick={() => pickFolder(f.id)} {...stylex.props(s.tap, s.folder, isOn && s.folderOn)}>
              <FolderPicture color={f.color} count={files.filter(x => x.folders.includes(f.id)).length} isShared={shared.includes(f.id)} />
              <span {...stylex.props(s.folderName)}>{f.name}</span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.two)}>
        <div {...stylex.props(s.panel)}>
          <h2 {...stylex.props(s.h2)} style={{marginBottom: 10}}>
            {folderName(folderId)}
          </h2>
          {inside.map(f => {
            const isOn = file !== undefined && f.id === file.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={isOn}
                onClick={() => {
                  setFileId(f.id);
                  setVersionAt(null);
                }}
                {...stylex.props(s.tap, s.fileRow, isOn && s.fileOn)}>
                {f.photo ? (
                  <CakePhoto cake={f.photo} xstyle={s.thumb} />
                ) : (
                  <svg viewBox="0 0 46 54" aria-hidden="true" {...stylex.props(s.thumb)}>
                    <rect x="1" y="1" width="44" height="52" rx="5" fill="#FFFFFF" stroke="#C5D0E2" strokeWidth="1.500" />
                    <path d="M9 13 H27 M9 23 H37 M9 31 H37 M9 39 H30" stroke="#8D9CB8" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                )}
                <span>
                  <span {...stylex.props(s.rowName)}>{f.name}</span>
                  <span {...stylex.props(s.quiet)}>{f.versions[f.versions.length - 1].date}</span>
                </span>
                <span {...stylex.props(s.rowEnd)}>
                  {f.versions.length > 1 && <span {...stylex.props(s.calm)}>v{f.versions.length}</span>}
                  {f.folders.length > 1 && !isPeeking && (
                    <span role="img" aria-label={\`In \${f.folders.map(folderName).join(' and ')}\`} title={f.folders.map(folderName).join(', ')} {...stylex.props(s.dots)}>
                      {FOLDERS.filter(x => f.folders.includes(x.id)).map(x => (
                        <span key={x.id} style={{backgroundColor: x.color}} {...stylex.props(s.folderDot)} />
                      ))}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
          {!isPeeking && (
            <div {...stylex.props(s.shareRow)}>
              <Switch label="Paul, our accountant, can view this folder" description={isShared ? 'View only. He cannot edit or delete.' : 'Only you can open it.'} value={isShared} onChange={() => setShared(isShared ? shared.filter(x => x !== folderId) : [...shared, folderId])} labelPosition="start" labelSpacing="spread" width="100%" />
            </div>
          )}
        </div>
        {file && version && (
          <div>
            {file.photo ? (
              <CakePhoto cake={file.photo} xstyle={s.bigPhoto} wide />
            ) : (
              <div {...stylex.props(s.paper)}>
                <h2 {...stylex.props(s.h2)} style={{color: '#182642', marginBottom: 10}}>
                  {file.name}
                </h2>
                {version.lines.map(([left, right]) => (
                  <div key={left} {...stylex.props(s.paperRow)}>
                    <span>{left}</span>
                    <strong>{right}</strong>
                  </div>
                ))}
              </div>
            )}
            {file.versions.length > 1 && <div role="group" aria-label="Versions" {...stylex.props(s.versions)}>
              {file.versions.map((v, i) => {
                const isOn = i === at;
                return (
                  <button key={\`\${v.date}\${i}\`} type="button" aria-pressed={isOn} onClick={() => setVersionAt(i)} {...stylex.props(s.tap, s.version, isOn && s.versionOn)}>
                    <strong>v{i + 1}</strong>
                    <br />
                    {v.date}
                  </button>
                );
              })}
            </div>}
            <p aria-live="polite" {...stylex.props(s.quiet)} style={{marginTop: 12}}>
              {file.versions.length > 1 ? '' : \`\${version.date}: \`}
              {version.change}.
            </p>
            {isOld && !isPeeking && <Button variant="secondary" xstyle={s.btn} label={\`Go back to version \${at + 1}\`} onClick={restore} style={{marginTop: 12}} />}
            {!isPeeking && (
              <div {...stylex.props(s.shareRow)} style={{display: 'block'}}>
                <h3 {...stylex.props(s.h3)}>Also lives in</h3>
                <p {...stylex.props(s.quiet)} style={{marginBottom: 12}}>
                  {others === 0 ? 'Just here for now. Tick another and it shows up there too.' : 'One file, not a copy. Change it once and it changes everywhere.'}
                </p>
                <div {...stylex.props(s.homes)}>
                  {FOLDERS.map(f => (
                    <CheckboxInput key={f.id} label={f.name} value={file.folders.includes(f.id)} onChange={() => toggleHome(f.id)} style={{minHeight: 44}} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ============= PAGE =============

const TABS: {id: View; name: string; icon: typeof SendIcon}[] = [
  {id: 'share', name: 'Share', icon: SendIcon},
  {id: 'today', name: 'Today', icon: CakeSliceIcon},
  {id: 'books', name: 'Books', icon: BookOpenIcon},
  {id: 'folders', name: 'Folders', icon: FolderIcon},
];

export default function SmbOmnichannelBusinessHub() {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [view, setView] = useState<View>('share');
  const [card, setCard] = useState<Card>({cake: 'berry', line: 'Pick a day, tell me about allergies, done.'});
  const [bookings, setBookings] = useState(FIRST_BOOKINGS);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [day, setDay] = useState(0);
  const [pickedId, setPickedId] = useState('b2');
  const [entries, setEntries] = useState(FIRST_ENTRIES);
  const [files, setFiles] = useState(FIRST_FILES);
  const [folderId, setFolderId] = useState<FolderId>('quotes');
  const [fileId, setFileId] = useState('obi-quote');
  const nextId = useRef(147);
  const waiting = bookings.filter(b => !b.isConfirmed).length;

  const show = (next: View) => {
    setView(next);
    window.scrollTo({top: 0});
  };
  const book = (b: NewBooking) => {
    const time = FREE_TIMES[bookings.filter(x => x.day === b.day).length % FREE_TIMES.length];
    const booking: Booking = {...b, id: \`n\${bookings.length}\`, time, note: '', isConfirmed: false};
    setBookings([booking, ...bookings]);
    setFreshId(booking.id);
    return booking;
  };
  const openBooking = (id: string) => {
    const booking = bookings.find(b => b.id === id);
    if (booking) setDay(booking.day);
    setPickedId(id);
    show('today');
  };
  const confirm = (b: Booking) => {
    const number = nextId.current++;
    setBookings(bookings.map(x => (x.id === b.id ? {...x, isConfirmed: true} : x)));
    setEntries([...entries, {id: \`dep-\${b.id}\`, day: 28, kind: 'card', amount: DEPOSIT, note: \`Deposit, \${b.name}\`}]);
    setFiles([
      {
        id: \`inv-\${b.id}\`,
        name: \`Invoice \${number}, \${b.name.split(' ').pop()}\`,
        folders: ['invoices', 'tax'],
        versions: [{date: 'Dec 28', change: \`Sent on \${CHANNELS[b.channel].name}\`, lines: [[\`\${CAKES[b.cake].name}, serves \${b.serves}\`, dollars(totalOf(b))], ['Deposit', dollars(-DEPOSIT)], ['Due at pickup', dollars(totalOf(b) - DEPOSIT)]]}],
      },
      ...files,
    ]);
  };
  const log = (e: Omit<Entry, 'id'>) => {
    const id = \`log-\${entries.length}\`;
    setEntries([...entries, {...e, id}]);
    if (e.kind === 'supplies') {
      setFiles([{id: \`rec-\${id}\`, name: \`Receipt, \${e.note.toLowerCase()}\`, folders: ['tax'], versions: [{date: \`Dec \${e.day}\`, change: 'Logged in Books', lines: [[e.note, dollars(e.amount)]]}]}, ...files]);
    }
  };
  const openInvoice = () => {
    const invoice = files.find(f => f.id === \`inv-\${pickedId}\`);
    setFolderId('invoices');
    if (invoice) setFileId(invoice.id);
    show('folders');
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <CakeDefs />
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.wrap, s.headerIn)}>
          <span {...stylex.props(s.brand)}>
            <PalomaMark size={36} />
            Paloma’s Cakes
          </span>
          {!isPhone && (
            <TabList value={view} onChange={value => show(value as View)} aria-label="Workspace">
              {TABS.map(t => (
                <Tab key={t.id} value={t.id} label={t.name} icon={<Icon icon={t.icon} size="sm" color="inherit" />} endContent={t.id === 'today' && waiting > 0 ? <span {...stylex.props(s.num)}>{waiting}</span> : undefined} />
              ))}
            </TabList>
          )}
          <span {...stylex.props(s.dateLine)}>Monday, December 28</span>
        </div>
      </header>
      <main {...stylex.props(s.wrap, s.main)}>
        {view === 'share' && <ShareView card={card} setCard={setCard} bookings={bookings} freshId={freshId} onBook={book} onOpen={openBooking} />}
        {view === 'today' && <TodayView bookings={bookings} day={day} setDay={setDay} pickedId={pickedId} setPickedId={setPickedId} onConfirm={confirm} goBooks={() => show('books')} goFolders={openInvoice} />}
        {view === 'books' && <BooksView entries={entries} onLog={log} />}
        {view === 'folders' && <FoldersView files={files} setFiles={setFiles} folderId={folderId} setFolderId={setFolderId} fileId={fileId} setFileId={setFileId} />}
      </main>
      {isPhone && (
        <nav aria-label="Workspace" {...stylex.props(s.bar)}>
          {TABS.map(t => {
            const isOn = t.id === view;
            return (
              <button key={t.id} type="button" aria-current={isOn ? 'page' : undefined} onClick={() => show(t.id)} {...stylex.props(s.tap, s.barItem, isOn && s.barOn)}>
                <Icon icon={t.icon} size="md" color="inherit" />
                {t.name}
                {t.id === 'today' && waiting > 0 && <span {...stylex.props(s.num, s.barNum)}>{waiting}</span>}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
`;export{e as default};