var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Plumbing, HVAC & Electrical Trades — the site for Yellow Van, eleven people
 * who fix pipes, heat and wires in Columbus, Ohio.
 *
 * Frame: LayoutHeader (mark, links, phone) | LayoutContent, one scrolling page:
 * the emergency strip, "What broke?" with the van, the house cut open, flat prices,
 * where the vans go, footer. Booking happens in a BottomSheet from anywhere.
 *
 * People arrive here with water on the floor. The house is the menu: press the
 * thing that broke, and you get what to turn off, what it costs, and who can
 * come today, in that order. The pipes, ducts or wires that feed it light up.
 *
 * Responsive contract:
 * - >=1000px: words beside the van, then the answer beside the house.
 * - 641-999px: the van sits under the question, the answer under the house.
 * - <=640px: the house crops to its walls and spots grow to thumb size. The
 *   phone number is a full-width button.
 *
 * Container policy: no cards. One photo, one house, one ruled price list, one map.
 *
 * Fixture policy: one photo, fixed prices, ZIP codes and arrival windows. No
 * clocks or randomness.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon, PhoneIcon} from 'lucide-react';

// ============= FIXTURES =============

const PHOTO = \`\${import.meta.env.BASE_URL}images/smb/smb-plumbing-hvac-trades.webp\`;

type Trade = 'pipes' | 'heat' | 'wires';
const TRADES: {id: Trade; name: string}[] = [
  {id: 'pipes', name: 'Plumbing'},
  {id: 'heat', name: 'Heat and air'},
  {id: 'wires', name: 'Electric'},
];
interface Trouble {
  id: string;
  trade: Trade;
  name: string;
  price: number;
  mins: string;
  gets: string;
  /** What to do while the van is on its way. */
  first: string;
  x: number;
  y: number;
}
const TROUBLES: Trouble[] = [
  {id: 'heater', trade: 'pipes', name: 'No hot water', price: 240, mins: '1 to 2 hours', gets: 'New element, thermostat or valve, and a flush', first: 'Turn the dial on the tank to “pilot” and leave the taps alone.', x: 262, y: 530},
  {id: 'toilet', trade: 'pipes', name: 'Toilet runs or will not flush', price: 165, mins: '45 minutes', gets: 'New insides, seal and supply line', first: 'Turn the small valve behind it clockwise until it stops.', x: 246, y: 262},
  {id: 'drain', trade: 'pipes', name: 'Blocked drain', price: 185, mins: '1 hour', gets: 'Snake, camera, and a look at why', first: 'Stop running water, and please skip the drain cleaner. It burns us.', x: 392, y: 272},
  {id: 'sink', trade: 'pipes', name: 'Leak under the sink', price: 175, mins: '45 minutes', gets: 'New trap or valve, parts included', first: 'Close both valves in the cupboard and put a bowl under it.', x: 336, y: 412},
  {id: 'main', trade: 'pipes', name: 'Burst pipe', price: 320, mins: '1 to 3 hours', gets: 'Cut out, replaced and tested', first: 'Close the main valve where the pipe enters the basement. Then call, do not book.', x: 120, y: 566},
  {id: 'furnace', trade: 'heat', name: 'No heat', price: 210, mins: '1 to 2 hours', gets: 'Igniter, sensor or motor, and a carbon monoxide test', first: 'Check the filter. If you smell gas, leave the house and call us from outside.', x: 604, y: 534},
  {id: 'ac', trade: 'heat', name: 'Air runs but is not cold', price: 195, mins: '1 hour', gets: 'Coil cleaned, pressure checked, capacitor swapped', first: 'Switch it off at the thermostat so the coil can thaw.', x: 896, y: 420},
  {id: 'panel', trade: 'wires', name: 'A breaker keeps tripping', price: 190, mins: '1 hour', gets: 'Fault traced and the breaker replaced', first: 'Leave it off. Unplug everything on that circuit.', x: 760, y: 528},
  {id: 'outlet', trade: 'wires', name: 'Dead outlet or switch', price: 140, mins: '30 minutes', gets: 'New outlet, box and cover', first: 'Switch its breaker off, and keep the kids out of the room.', x: 778, y: 276},
];
const OTHERS: {trade: Trade; name: string; price: number; mins: string; gets: string}[] = [
  {trade: 'pipes', name: 'New water heater, 50 gallon', price: 1890, mins: '4 hours', gets: 'The tank, the work, and the old one hauled away'},
  {trade: 'heat', name: 'Furnace tune-up', price: 95, mins: '45 minutes', gets: 'Cleaned, tested, and a new filter'},
  {trade: 'wires', name: 'Car charger, installed', price: 780, mins: '3 hours', gets: 'Permit, breaker and up to 40 feet of wire'},
];

interface Zone {
  zip: string;
  name: string;
  /** Minutes away. Zero when the vans only go there on Thursdays. */
  mins: number;
  path: string;
  x: number;
  y: number;
}
const ZONES: Zone[] = [
  {zip: '43214', name: 'Clintonville', mins: 25, path: 'M250 60h140v110H270Z', x: 326, y: 116},
  {zip: '43212', name: 'Grandview', mins: 20, path: 'M120 150 262 170l18 90H150Z', x: 206, y: 216},
  {zip: '43201', name: 'Short North', mins: 15, path: 'M270 170h120v90H282Z', x: 334, y: 216},
  {zip: '43215', name: 'Downtown', mins: 10, path: 'M282 260h108v80H276Z', x: 334, y: 302},
  {zip: '43206', name: 'German Village', mins: 15, path: 'M276 340h114l24 96H262Z', x: 336, y: 390},
  {zip: '43209', name: 'Bexley', mins: 25, path: 'M390 220h130v120H390Z', x: 456, y: 282},
  {zip: '43081', name: 'Westerville', mins: 40, path: 'M390 24h140v196H390Z', x: 460, y: 106},
  {zip: '43017', name: 'Dublin', mins: 0, path: 'M60 30h190v30l12 110-142-20Z', x: 160, y: 88},
  {zip: '43123', name: 'Grove City', mins: 0, path: 'M96 260h184l-18 176H70Z', x: 172, y: 346},
];
const HOURS = [
  {time: '11 am to 1 pm', who: 'Rosa', isOpen: false},
  {time: '1 to 3 pm', who: 'Marcus', isOpen: true},
  {time: '3 to 5 pm', who: 'Rosa', isOpen: true},
  {time: '5 to 7 pm', who: 'Deb', isOpen: true},
];
const PHONE_NUMBER = '(614) 555-0111';

const troubleOf = (id: string) => TROUBLES.find(item => item.id === id) ?? TROUBLES[0];
const zoneOf = (zip: string) => ZONES.find(item => item.zip === zip);

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#14191B, #E4F53C)',
  '--color-text-accent': 'light-dark(#14191B, #E4F53C)',
  '--color-on-accent': 'light-dark(#EEFF52, #14191B)',
  '--color-accent-muted': 'light-dark(rgba(20, 25, 27, 0.09), rgba(228, 245, 60, 0.15))',
  '--color-neutral': 'light-dark(rgba(20, 25, 27, 0.08), rgba(236, 242, 240, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #101416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D2326)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D2326)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1D2326)',
  '--color-text-primary': 'light-dark(#14191B, #F1F5F3)',
  '--color-text-secondary': 'light-dark(#525C60, #A8B4B6)',
  '--color-border': 'light-dark(rgba(20, 25, 27, 0.2), rgba(236, 242, 240, 0.2))',
  '--size-element-md': '42px',
  '--size-element-lg': '50px',
  '--text-label-size': '17px',
  '--text-body-size': '17px',
  '--yv-loud': 'light-dark(#E2F33A, #1A2023)',
  '--yv-loud-ink': 'light-dark(#14191B, #F1F5F3)',
  '--yv-strip': 'light-dark(#14191B, #E4F53C)',
  '--yv-strip-ink': 'light-dark(#EEFF52, #14191B)',
  '--yv-soil': 'light-dark(#C9DA24, #2A3134)',
  '--yv-soil2': 'light-dark(#B5C51B, #353D41)',
  '--yv-wall': 'light-dark(#FFFFFF, #E8EEEC)',
  '--yv-room': 'light-dark(#F1F4EE, #D3DCDA)',
  '--yv-shade': 'light-dark(#DCE2DA, #B7C3C1)',
  '--yv-stuff': 'light-dark(#AEB9B4, #8B9A98)',
  '--yv-ink': 'light-dark(#14191B, #5D6B70)',
  '--yv-pipes': '#1F6FEB',
  '--yv-heat': '#F0562B',
  '--yv-wires': '#8A3FD1',
  '--yv-map': 'light-dark(#EDF1EE, #1D2326)',
  '--yv-zone': 'light-dark(#D3DBD6, #333C40)',
  '--yv-zone-far': 'light-dark(#E4E9E6, #262D30)',
  '--yv-river': 'light-dark(#8FB9E8, #2F5C8F)',
} as CSSProperties;

const DISPLAY = 'Futura, "Jost", "Century Gothic", "Avenir Next", "Trebuchet MS", sans-serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const ping = stylex.keyframes({from: {transform: 'scale(0.7)', opacity: 0.8}, to: {transform: 'scale(1.9)', opacity: 0}});
const flow = stylex.keyframes({to: {strokeDashoffset: -48}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 18, lineHeight: '27px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--yv-loud)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 50, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}, color: 'var(--yv-loud-ink)'},
  brand: {display: 'flex', alignItems: 'center', gap: 12, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, letterSpacing: '-0.035em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 24, fontWeight: 650},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  strip: {backgroundColor: 'var(--yv-strip)', color: 'var(--yv-strip-ink)'},
  stripIn: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 4, flexWrap: 'wrap', paddingBlock: {default: 9, [PHONE]: 10}, lineHeight: '24px'},
  stripCall: {display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: {default: 32, [PHONE]: 44}, color: 'inherit', fontWeight: 700, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 4, fontVariantNumeric: 'tabular-nums'},

  // ---- what broke ----
  hero: {backgroundColor: 'var(--yv-loud)', color: 'var(--yv-loud-ink)', overflow: 'hidden'},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 390px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 44, rowGap: 26, alignItems: 'end', paddingBlockStart: {default: 28, [PHONE]: 12}},
  ask: {display: 'grid', justifyItems: 'start', alignContent: 'start', alignSelf: 'stretch'},
  askGo: {display: 'flex', flexWrap: 'wrap', gap: 10, marginBlockStart: 26, width: {default: 'auto', [PHONE]: '100%'}},
  van: {margin: 0, marginInline: {default: 0, [PHONE]: -20}},
  vanPhoto: {display: 'block', width: '100%', height: {default: 460, [STACK]: 420, [PHONE]: 250}, objectFit: 'cover', objectPosition: {default: '55% 60%', [PHONE]: '58% 60%'}, borderRadius: {default: 14, [PHONE]: 0}},
  vanNote: {marginBlockStart: 10, paddingInline: {default: 0, [PHONE]: 20}, fontSize: 16, lineHeight: '22px'},
  fix: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 390px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 44, rowGap: 14, alignItems: 'end', paddingBlockStart: {default: 72, [PHONE]: 48}},
  press: {margin: 0, alignSelf: 'start', color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontSize: {default: 50, [PHONE]: 40}, lineHeight: 0.98, letterSpacing: '-0.052em', textWrap: 'balance'},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontSize: {default: 'clamp(76px, 7.6vw, 104px)', [PHONE]: 66}, lineHeight: 0.88, letterSpacing: '-0.058em'},
  lede: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '27px', textWrap: 'pretty'},
  answer: {display: 'grid', gap: 16, justifyItems: 'start', paddingBlock: {default: 26, [STACK]: 26}, minHeight: {default: 340, [STACK]: 0}, alignContent: 'start'},
  answerName: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, lineHeight: '33px', letterSpacing: '-0.04em', textWrap: 'balance'},
  money: {display: 'flex', alignItems: 'center', gap: 16},
  price: {fontFamily: DISPLAY, fontWeight: 700, fontSize: 68, lineHeight: 0.9, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  first: {margin: 0, fontSize: 18, lineHeight: '27px', textWrap: 'pretty', minHeight: {default: 81, [STACK]: 0}},
  strong: {fontWeight: 700},
  house: {gridColumn: {default: 2, [STACK]: 1}, gridRow: {default: '1 / 3', [STACK]: 'auto'}, marginInlineEnd: {default: -40, [STACK]: -36, [PHONE]: -20}, marginInlineStart: {default: 0, [STACK]: -36, [PHONE]: -20}, alignSelf: 'end'},
  houseArt: {display: 'block', width: '100%', height: 'auto', overflow: {default: 'visible', [STACK]: 'hidden'}},
  spot: {cursor: 'pointer', outlineStyle: 'none'},
  spotDot: {strokeWidth: {default: 4, ':is(g:hover > *)': 7, ':is(g:focus-visible > *)': 9}, transitionProperty: 'stroke-width', transitionDuration: '120ms'},
  ping: {animationName: {default: ping, [REDUCED]: 'none'}, animationDuration: '1.8s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-out', transformBox: 'fill-box', transformOrigin: 'center', opacity: {default: 1, [REDUCED]: 0}},
  run: {opacity: 0.4, transitionProperty: 'opacity', transitionDuration: '200ms'},
  runOn: {opacity: 1},
  pulse: {animationName: {default: flow, [REDUCED]: 'none'}, animationDuration: '1.1s', animationIterationCount: 'infinite', animationTimingFunction: 'linear'},

  section: {paddingBlockStart: {default: 112, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontSize: {default: 60, [PHONE]: 42}, lineHeight: 0.98, letterSpacing: '-0.052em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '27px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},
  head: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 22, flexWrap: 'wrap', marginBlockEnd: {default: 32, [PHONE]: 22}},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- prices ----
  row: {display: 'grid', gridTemplateColumns: {default: '6px minmax(0, 5fr) minmax(0, 6fr) 110px 96px', [STACK]: '6px minmax(0, 1fr) 96px 96px', [PHONE]: '6px minmax(0, 1fr) auto'}, columnGap: 20, rowGap: {default: 2, [PHONE]: 8}, alignItems: 'center', paddingBlock: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  wire: {alignSelf: 'stretch', minHeight: 40, borderRadius: 3, gridRow: {default: 'auto', [PHONE]: '1 / 3'}},
  rowName: {fontSize: 20, lineHeight: '27px', fontWeight: 650, letterSpacing: '-0.015em'},
  rowGets: {display: {default: 'block', [STACK]: 'none'}, color: 'var(--color-text-secondary)'},
  rowPrice: {fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, lineHeight: '32px', letterSpacing: '-0.05em', textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  rowGo: {display: 'flex', justifyContent: 'end', gridColumn: {default: 'auto', [PHONE]: 3}},
  rowMins: {display: {default: 'none', [PHONE]: 'block'}, gridColumn: 2, color: 'var(--color-text-secondary)'},

  // ---- the map ----
  where: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 28, alignItems: 'center'},
  zipForm: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 10, alignItems: 'end', marginBlockStart: 28, maxWidth: 420},
  reply: {marginBlockStart: 24, minHeight: 112},
  replyBig: {fontFamily: DISPLAY, fontWeight: 700, fontSize: 34, lineHeight: 1.08, letterSpacing: '-0.045em', textWrap: 'balance'},
  map: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--yv-map)', borderRadius: 14},
  zone: {cursor: 'pointer', outlineStyle: 'none'},
  zoneFill: {fill: {default: 'var(--yv-zone)', ':is(g:hover > *)': 'var(--yv-soil2)'}, stroke: {default: 'var(--yv-map)', ':is(g:focus-visible > *)': 'var(--color-accent)'}, strokeWidth: 6, transitionProperty: 'fill', transitionDuration: '160ms'},
  zoneFar: {fill: {default: 'var(--yv-zone-far)', ':is(g:hover > *)': 'var(--yv-zone)'}},
  zoneOn: {fill: 'var(--color-accent)'},

  foot: {marginBlockStart: {default: 112, [PHONE]: 76}, backgroundColor: 'var(--yv-strip)', color: 'var(--yv-strip-ink)', paddingBlock: {default: 60, [PHONE]: 44}},
  footIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 24, alignItems: 'end'},

  // ---- the sheet ----
  sheet: {display: 'grid', gap: 18, paddingBlockEnd: 8},
  sheetTitle: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 700, fontSize: 32, lineHeight: 1.05, letterSpacing: '-0.045em', textWrap: 'balance'},
  slots: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8},
  slot: {display: 'grid', alignContent: 'center', justifyItems: 'start', minHeight: 68, paddingInline: 14, borderWidth: 0, borderRadius: 12, font: 'inherit', textAlign: 'start', color: 'inherit', cursor: 'pointer', backgroundColor: 'var(--color-neutral)', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  slotOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  slotOff: {cursor: 'default', color: 'var(--color-text-secondary)', backgroundColor: 'transparent'},
  small: {fontSize: 16, lineHeight: '22px'},
  vanArt: {display: 'block', width: '100%', height: 'auto', borderRadius: 14, backgroundColor: 'var(--yv-loud)'},
});

// ============= THE VAN =============

/** 260 by 130, wheels on the bottom edge. */
function Van() {
  return (
    <g>
      <path d="M0 100V22C0 9 8 2 22 2h146c12 0 20 4 27 14l24 34 28 9c9 3 13 9 13 18v23c0 6-4 10-10 10H10c-6 0-10-4-10-10Z" fill="#F4E11B" />
      <path d="M0 74h260v14H0Z" fill="#14191B" />
      <path d="M150 16h18c8 0 13 3 17 9l18 27h-53Z" fill="#CFE3EA" />
      <path d="M160 16 150 38" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M138 8v94M14 24v0" stroke="#D2BF0C" strokeWidth="4" />
      <path d="M146 62h18" stroke="#14191B" strokeWidth="5" strokeLinecap="round" />
      <path d="M244 62h16v12h-16Z" fill="#FFFFFF" />
      <path d="M20-8h112v7H20ZM34-1v6M112-1v6" fill="#8B9A98" stroke="#8B9A98" strokeWidth="4" />
      <path d="M44 34h26v16c0 10-26 10-26 0ZM57 20v14M94 24l-14 24h12l-6 18 22-26H94l8-16Z" fill="#14191B" stroke="#14191B" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="54" cy="108" r="23" fill="#14191B" />
      <circle cx="54" cy="108" r="10" fill="#C9D1CF" />
      <circle cx="204" cy="108" r="23" fill="#14191B" />
      <circle cx="204" cy="108" r="10" fill="#C9D1CF" />
    </g>
  );
}

// ============= THE HOUSE =============

const RUNS: Record<Trade, string> = {
  pipes: 'M0 566H214M214 590V250M214 250H440V262M214 440H346V420M262 566V590M214 566H262M302 500V440',
  heat: 'M604 496V462H508V190M508 330H560M508 462H820M508 190H560M650 566H856V446H880',
  wires: 'M760 494V462H806V190M806 300H790M806 380H700M806 190H620M806 462H884V434',
};

function House({pickedId, onPick}: {pickedId: string; onPick: (id: string) => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const active = troubleOf(pickedId).trade;
  const size = isPhone ? 30 : 22;
  const press = (event: KeyboardEvent, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onPick(id);
    }
  };
  return (
    <svg viewBox={isPhone ? '66 14 890 640' : '0 10 1000 640'} role="group" aria-label="A house cut open. Press what broke." {...stylex.props(s.houseArt)}>
      <path d="M-62 860C-62 520-60 460-8 460H2400v400Z" fill="var(--yv-soil)" />
      <path d="M-8 460H2400v10H-22Z" fill="var(--yv-soil2)" />
      <path d="M40 500h44M88 640h60M930 600h52M890 520h36M100 512h26M960 540h30M1060 500h70M1090 610h50" stroke="var(--yv-soil2)" strokeWidth="9" strokeLinecap="round" />

      {/* shell */}
      <path d="M140 178 500 26l360 152Z" fill="var(--yv-ink)" />
      <path d="M640 40h54v70l-54-24Z" fill="var(--yv-ink)" />
      <path d="M238 170 500 58l262 112Z" fill="var(--yv-shade)" />
      <path d="M400 170v-28h70v28ZM478 170v-44h54v44ZM544 170v-20h44v20Z" fill="var(--yv-stuff)" />
      <path d="M168 170h664v450H168Z" fill="var(--yv-ink)" />
      <path d="M184 184h302v122H184ZM500 184h316v122H500Z" fill="var(--yv-wall)" />
      <path d="M184 322h302v126H184ZM500 322h316v126H500Z" fill="var(--yv-wall)" />
      <path d="M184 474h632v132H184Z" fill="var(--yv-room)" />

      {/* bathroom */}
      <path d="M184 244h302v62H184Z" fill="var(--yv-room)" />
      <path d="M226 236h40v32h-40ZM222 268h48c0 16-8 22-16 24v14h-18v-14c-8-2-14-8-14-24Z" fill="var(--yv-stuff)" />
      <path d="M340 262h132c0 26-12 40-34 40h-64c-22 0-34-14-34-40Z" fill="var(--yv-stuff)" />
      <path d="M332 256h148v9H332Z" fill="var(--yv-ink)" />
      <path d="M288 198h32v32h-32Z" fill="var(--yv-shade)" />

      {/* bedroom */}
      <path d="M560 262h148v44H560Z" fill="var(--yv-stuff)" />
      <path d="M560 250h40v18h-40Z" fill="var(--yv-shade)" />
      <path d="M548 232h12v74h-12Z" fill="var(--yv-ink)" />
      <path d="M728 280h34v26h-34Z" fill="var(--yv-shade)" />
      <path d="M745 280v-20M732 260l7-22h13l7 22Z" fill="var(--yv-stuff)" stroke="var(--yv-stuff)" strokeWidth="4" />
      <path d="M612 200h64v38h-64Z" fill="var(--yv-shade)" />

      {/* kitchen */}
      <path d="M200 356h54v92h-54Z" fill="var(--yv-shade)" />
      <path d="M264 394h206v54H264Z" fill="var(--yv-stuff)" />
      <path d="M258 386h218v10H258Z" fill="var(--yv-ink)" />
      <path d="M318 394h70v54h-70Z" fill="var(--yv-shade)" />
      <path d="M346 386v-20h18" stroke="var(--yv-ink)" strokeWidth="6" fill="none" />
      <path d="M280 336h60v26h-60ZM400 336h70v26h-70Z" fill="var(--yv-shade)" />

      {/* living room */}
      <path d="M552 398c0-14 8-18 20-18h108c14 0 20 6 20 18v50H552Z" fill="var(--yv-stuff)" />
      <path d="M540 408h26v40h-26ZM686 408h26v40h-26Z" fill="var(--yv-shade)" />
      <path d="M740 420h64v28h-64ZM736 366h70v44h-70Z" fill="var(--yv-ink)" />
      <path d="M742 372h58v32h-58Z" fill="var(--yv-shade)" />

      {/* basement */}
      <path d="M236 494h52c6 0 10 4 10 10v88c0 6-4 10-10 10h-52c-6 0-10-4-10-10v-88c0-6 4-10 10-10Z" fill="var(--yv-stuff)" />
      <path d="M226 520h72M226 574h72" stroke="var(--yv-shade)" strokeWidth="5" />
      <path d="M342 530h70v76h-70ZM422 530h54v76h-54Z" fill="var(--yv-shade)" />
      <circle cx="377" cy="572" r="22" fill="var(--yv-stuff)" />
      <path d="M560 496h90v110h-90Z" fill="var(--yv-stuff)" />
      <path d="M572 576h66M572 586h66" stroke="var(--yv-shade)" strokeWidth="4" />
      <path d="M732 490h56v78h-56Z" fill="var(--yv-stuff)" />
      <path d="M742 502h36v54h-36Z" fill="var(--yv-shade)" />
      <path d="M510 606v-20h-14M492 606v-40" stroke="var(--yv-stuff)" strokeWidth="6" fill="none" />

      {/* air unit outside */}
      <path d="M852 396h88v64h-88Z" fill="var(--yv-ink)" />
      <path d="M862 408h68M862 420h68M862 432h68M862 444h68" stroke="var(--yv-stuff)" strokeWidth="5" />

      {TRADES.map(trade => {
        const isOn = trade.id === active;
        return (
          <g key={trade.id} fill="none" strokeLinejoin="round" strokeLinecap="round" {...stylex.props(s.run, isOn && s.runOn)}>
            <path d={RUNS[trade.id]} stroke={\`var(--yv-\${trade.id})\`} strokeWidth={isOn ? 10 : 5} />
            {isOn && <path d={RUNS[trade.id]} stroke="#FFFFFF" strokeWidth="3.500" strokeDasharray="8 16" {...stylex.props(s.pulse)} />}
          </g>
        );
      })}

      {TROUBLES.map(item => {
        const isOn = item.id === pickedId;
        return (
          <g key={item.id} role="button" tabIndex={0} aria-pressed={isOn} aria-label={item.name} transform={\`translate(\${item.x} \${item.y})\`} onClick={() => onPick(item.id)} onKeyDown={event => press(event, item.id)} {...stylex.props(s.spot)}>
            <circle r={isPhone ? 52 : 36} fill="transparent" />
            {isOn && <circle r={size} fill={\`var(--yv-\${item.trade})\`} {...stylex.props(s.ping)} />}
            <circle r={isOn ? size + 3 : size - 2} fill={isOn ? \`var(--yv-\${item.trade})\` : '#FFFFFF'} stroke={isOn ? '#FFFFFF' : \`var(--yv-\${item.trade})\`} {...stylex.props(s.spotDot)} />
            <path d={isOn ? 'M-9 0-3 7 9-7' : 'M-8 0H8M0-8V8'} transform={isPhone ? 'scale(1.35)' : undefined} stroke={isOn ? '#FFFFFF' : \`var(--yv-\${item.trade})\`} strokeWidth="4.500" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
    </svg>
  );
}

// ============= THE MAP =============

function ServiceMap({zip, onPick}: {zip: string; onPick: (zip: string) => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  return (
    <svg viewBox="30 0 530 460" role="group" aria-label="Map of where we go" {...stylex.props(s.map)}>
      {ZONES.map(zone => {
        const isOn = zone.zip === zip;
        const isFar = zone.mins === 0;
        return (
          <g
            key={zone.zip}
            role="button"
            tabIndex={0}
            aria-pressed={isOn}
            aria-label={\`\${zone.name}, \${zone.zip}\`}
            onClick={() => onPick(zone.zip)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onPick(zone.zip);
              }
            }}
            {...stylex.props(s.zone)}
          >
            <path d={zone.path} strokeLinejoin="round" {...stylex.props(s.zoneFill, isFar && s.zoneFar, isOn && s.zoneOn)} />
          </g>
        );
      })}
      <g pointerEvents="none">
        <path d="M232-6c10 70-8 110 20 160s40 80 24 130-10 110-4 190" stroke="var(--yv-river)" strokeWidth="11" fill="none" strokeLinecap="round" />
        <path d="M392-10v352l30 130" stroke="var(--yv-map)" strokeWidth="5" fill="none" />
        {ZONES.map(zone => {
          const isOn = zone.zip === zip;
          return (
            <text key={zone.zip} x={zone.x} y={zone.y} textAnchor="middle" fontSize={isPhone ? 18.5 : 16.5} fontWeight="650" fontFamily="var(--font-family-body)" fill={isOn ? 'var(--color-on-accent)' : 'var(--color-text-primary)'}>
              {zone.name}
              <tspan x={zone.x} dy="21" fontWeight="450">
                {zone.zip}
              </tspan>
            </text>
          );
        })}
      </g>
    </svg>
  );
}

// ============= BOOKING =============

interface BookingProps {
  troubleId: string;
  zip: string;
  onTrouble: (id: string) => void;
  onZip: (zip: string) => void;
  onClose: () => void;
}
function Booking({troubleId, zip, onTrouble, onZip, onClose}: BookingProps) {
  const [slot, setSlot] = useState(1);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const trouble = troubleOf(troubleId);
  const zone = zoneOf(zip);
  const chosen = HOURS[slot];

  const send = () => {
    if (!zone) setError('That ZIP is not one of ours. Call and we will find someone.');
    else if (zone.mins === 0) setError(\`We are in \${zone.name} on Thursdays. Call and we will hold one for you.\`);
    else if (name.trim() === '') setError('Who should we ask for at the door?');
    else {
      setError('');
      setSent(true);
    }
  };
  if (isSent && zone) {
    return (
      <div role="status" {...stylex.props(s.sheet)}>
        <svg viewBox="0 0 420 170" aria-hidden {...stylex.props(s.vanArt)}>
          <path d="M0 146h420v30H0Z" fill="var(--yv-soil2)" />
          <path d="M8 74h52M24 98h30M2 118h44" stroke="var(--yv-soil2)" strokeWidth="7" strokeLinecap="round" />
          <g transform="translate(92 16)">
            <Van />
          </g>
        </svg>
        <h2 {...stylex.props(s.sheetTitle)}>
          {chosen.who} is coming, {name.trim()}
        </h2>
        <div>
          Today, {chosen.time}, to {zone.name}. {trouble.name}, \${trouble.price}, and that is the whole bill. {chosen.who} will text from the road, about {zone.mins} minutes out.
        </div>
        <div>
          <span {...stylex.props(s.strong)}>Until then:</span> {trouble.first}
        </div>
        <Button size="lg" variant="primary" label="Done" width="100%" xstyle={s.cta} onClick={onClose} />
      </div>
    );
  }
  return (
    <div {...stylex.props(s.sheet)}>
      <h2 {...stylex.props(s.sheetTitle)}>Send a van today</h2>
      <Selector size="lg" label="What broke" width="100%" value={troubleId} onChange={onTrouble} options={TROUBLES.map(item => ({value: item.id, label: \`\${item.name}, $\${item.price}\`}))} />
      <div role="group" aria-label="Arrival window" {...stylex.props(s.slots)}>
        {HOURS.map((item, i) => {
          const isOn = i === slot;
          return (
            <button key={item.time} type="button" disabled={!item.isOpen} aria-pressed={isOn} onClick={() => setSlot(i)} {...stylex.props(s.slot, !item.isOpen && s.slotOff, isOn && s.slotOn)}>
              <span {...stylex.props(s.strong)}>{item.time}</span>
              <span {...stylex.props(s.small)}>{item.isOpen ? \`\${item.who} is free\` : 'Taken'}</span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.slots)}>
        <TextInput
          size="lg"
          label="ZIP code"
          width="100%"
          value={zip}
          onChange={value => {
            onZip(value.replace(/\\D/g, '').slice(0, 5));
            setError('');
          }}
        />
        <TextInput
          size="lg"
          label="Your name"
          width="100%"
          value={name}
          onChange={value => {
            setName(value);
            setError('');
          }}
          onEnter={send}
        />
      </div>
      {error !== '' && (
        <div role="alert" style={{color: 'var(--color-text-error)', fontWeight: 600}}>
          {error}
        </div>
      )}
      <Button size="lg" variant="primary" width="100%" label={\`Send \${chosen.who}, $\${trouble.price}\`} xstyle={s.cta} onClick={send} />
    </div>
  );
}

// ============= PAGE =============

export default function SmbPlumbingHvacTrades() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [troubleId, setTroubleId] = useState('heater');
  const [trade, setTrade] = useState<Trade | 'all'>('all');
  const [zip, setZip] = useState('43201');
  const [typed, setTyped] = useState('43201');
  const [isOpen, setOpen] = useState(false);
  const houseRef = useRef<HTMLDivElement>(null);
  const pricesRef = useRef<HTMLElement>(null);
  const whereRef = useRef<HTMLElement>(null);

  const trouble = troubleOf(troubleId);
  const zone = zoneOf(zip);
  const isUrgent = trouble.id === 'main';
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const pickZip = (value: string) => {
    setZip(value);
    setTyped(value);
  };
  const book = (id: string) => {
    setTroubleId(id);
    setOpen(true);
  };
  const rows = [...TROUBLES.map(item => ({...item, id: item.id === 'main' ? null : item.id})), ...OTHERS.map(item => ({...item, id: null}))]
    .filter(item => trade === 'all' || item.trade === trade)
    .sort((a, b) => a.price - b.price);
  const links = [
    {label: 'Prices', onClick: () => go(pricesRef)},
    {label: 'Where we go', onClick: () => go(whereRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <svg width="54" height="28" viewBox="-4 -12 268 146" aria-hidden>
                  <Van />
                </svg>
                Yellow Van
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              {!isPhone && <Button variant="primary" label="Send a van" xstyle={s.cta} onClick={() => setOpen(true)} />}
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={[...links, {label: 'Send a van', onClick: () => setOpen(true)}]} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <div {...stylex.props(s.strip)}>
                <div {...stylex.props(s.wrap, s.stripIn)}>
                  <span>Water coming in, or no heat tonight? Do not fill in a form. A person answers, day and night.</span>
                  <a href="tel:+16145550111" {...stylex.props(s.stripCall)}>
                    <Icon icon={PhoneIcon} size="sm" color="inherit" />
                    {PHONE_NUMBER}
                  </a>
                </div>
              </div>

              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div {...stylex.props(s.ask)}>
                    <h1 {...stylex.props(s.h1)}>What broke?</h1>
                    <p {...stylex.props(s.lede)}>Pipes, heat and wires in Columbus. You get a price before we get in the van, and the van already has the part.</p>
                    <div {...stylex.props(s.askGo)}>
                      <Button size="lg" variant="primary" label="Show us what broke" xstyle={[s.cta, s.wide]} onClick={() => go(houseRef)} />
                    </div>
                  </div>
                  <figure {...stylex.props(s.van)}>
                    <img src={PHOTO} alt="A work van parked on a leafy street with its side door open, showing copper pipe, wrenches and sorted bins of fittings" {...stylex.props(s.vanPhoto)} />
                    <figcaption {...stylex.props(s.vanNote)}>Van three, the week before we painted it yellow. 1,140 parts, all in the right bin.</figcaption>
                  </figure>
                </div>
                <div ref={houseRef} {...stylex.props(s.wrap, s.fix)}>
                  <h2 {...stylex.props(s.press)}>Press it on the house</h2>
                  <div {...stylex.props(s.house)}>
                    <House pickedId={troubleId} onPick={setTroubleId} />
                  </div>
                  <div aria-live="polite" {...stylex.props(s.answer)}>
                    <h3 {...stylex.props(s.answerName)}>{trouble.name}</h3>
                    <div {...stylex.props(s.money)}>
                      <span {...stylex.props(s.price)}>\${trouble.price}</span>
                      <span>
                        parts and all
                        <br />
                        {trouble.mins}
                      </span>
                    </div>
                    <p {...stylex.props(s.first)}>
                      <span {...stylex.props(s.strong)}>Do this now:</span> {trouble.first}
                    </p>
                    {isUrgent ? (
                      <Button size="lg" variant="primary" label={\`Call \${PHONE_NUMBER}\`} href="tel:+16145550111" icon={<Icon icon={PhoneIcon} size="sm" color="inherit" />} xstyle={[s.cta, s.wide]} />
                    ) : (
                      <Button size="lg" variant="primary" label="Send someone today" xstyle={[s.cta, s.wide]} onClick={() => setOpen(true)} />
                    )}
                  </div>
                </div>
              </section>

              <section ref={pricesRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.head)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>The price is the price</h2>
                    <p {...stylex.props(s.sub)}>No hourly rate and no visit fee. If it takes us longer than we thought, that is our afternoon, not your money.</p>
                  </div>
                  <SegmentedControl size="lg" layout={isPhone ? 'fill' : 'hug'} label="Trade" value={trade} onChange={value => setTrade(value as Trade | 'all')} xstyle={s.wide}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="pipes" label={isPhone ? 'Pipes' : 'Plumbing'} />
                    <SegmentedControlItem value="heat" label={isPhone ? 'Heat' : 'Heat and air'} />
                    <SegmentedControlItem value="wires" label={isPhone ? 'Wires' : 'Electric'} />
                  </SegmentedControl>
                </div>
                {rows.map(item => (
                  <div key={item.name} {...stylex.props(s.row)}>
                    <span style={{backgroundColor: \`var(--yv-\${item.trade})\`}} {...stylex.props(s.wire)} />
                    <span {...stylex.props(s.rowName)}>{item.name}</span>
                    <span {...stylex.props(s.rowGets)}>{item.gets}</span>
                    <span {...stylex.props(s.rowPrice)}>\${item.price.toLocaleString('en-US')}</span>
                    <span {...stylex.props(s.rowMins)}>{item.mins}</span>
                    <span {...stylex.props(s.rowGo)}>
                      <Button size="lg" variant="secondary" label={item.id ? 'Book' : 'Call'} aria-label={\`\${item.id ? 'Book' : 'Call about'} \${item.name}\`} xstyle={s.cta} href={item.id ? undefined : 'tel:+16145550111'} onClick={item.id ? () => book(item.id ?? 'heater') : undefined} />
                    </span>
                  </div>
                ))}
              </section>

              <section ref={whereRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.where)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>Do we come to you?</h2>
                    <div {...stylex.props(s.zipForm)}>
                      <TextInput size="lg" label="ZIP code" width="100%" value={typed} onChange={value => setTyped(value.replace(/\\D/g, '').slice(0, 5))} onEnter={() => setZip(typed)} />
                      <Button size="lg" variant="primary" label="Check" xstyle={s.cta} isDisabled={typed.length < 5} onClick={() => setZip(typed)} />
                    </div>
                    <div aria-live="polite" {...stylex.props(s.reply)}>
                      <div {...stylex.props(s.replyBig)}>{!zone ? \`Not \${zip}, sorry\` : zone.mins === 0 ? \`Yes, on Thursdays\` : \`Yes, about \${zone.mins} minutes away\`}</div>
                      <div {...stylex.props(s.quiet)}>
                        {!zone ? 'It is too far for us to be quick. Call anyway, we know good people in most of Ohio.' : zone.mins === 0 ? \`One van goes to \${zone.name} every Thursday. For emergencies, call.\` : \`Three vans are near \${zone.name} today, and two of them have room this afternoon.\`}
                      </div>
                    </div>
                  </div>
                  <ServiceMap zip={zip} onPick={pickZip} />
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.foot)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <h2 {...stylex.props(s.h2)}>If it leaks again in two years, we come back free</h2>
                <div>
                  <a href="tel:+16145550111" {...stylex.props(s.stripCall)}>
                    {PHONE_NUMBER}
                  </a>
                  <br />
                  1190 Goodale Street, Columbus
                  <br />
                  Ohio licenses PL 47120, HV 32288, EL 45016
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
      <BottomSheet label="Send a van" isOpen={isOpen} onOpenChange={setOpen} padding={5} style={{maxWidth: 480, marginInline: 'auto'}}>
        {isOpen && <Booking troubleId={troubleId} zip={zip} onTrouble={setTroubleId} onZip={pickZip} onClose={() => setOpen(false)} />}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};