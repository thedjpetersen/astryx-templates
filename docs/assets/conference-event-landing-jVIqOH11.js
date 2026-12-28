var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Conference Event Landing — the page for Interface 2026, two days of talks in
 * an old tram depot in Lisbon.
 *
 * Frame: LayoutHeader (mark, links, tickets) | LayoutContent, one scrolling
 * page: the tram map of the two days, the stop you are at, everyone who talks,
 * your ticket, the way there, small print, footer.
 *
 * The programme is a tram map. Three rooms are three lines and every talk is a
 * stop. Press a stop and your own route is redrawn through it, the tram moves
 * there, and the ticket further down prints the same route.
 *
 * Responsive contract:
 * - >=1240px: the map runs left to right, 1200 wide, lines bleed off the page.
 * - 641-1239px: the map runs top to bottom, one talk to a row, with a
 *   line about each from 760px.
 * - <=640px: same, with the ticket and the hill under their controls, and links
 *   in a menu.
 *
 * Container policy: the ticket is the only object with an edge. The map, the
 * band for the current stop, and the ruled text carry the rest.
 *
 * Fixture policy: two fixed days, 30 stops, fixed prices and hills. No clocks,
 * randomness, or photos.
 */

import {useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type LineAt = 0 | 1 | 2;
interface Line {
  name: string;
  room: string;
  paint: string;
  ink: string;
}
const LINES: Line[] = [
  {name: 'Hands', room: 'the workshop', paint: 'var(--if-hands)', ink: '#1B1400'},
  {name: 'Eyes', room: 'the paint hall', paint: 'var(--if-eyes)', ink: 'var(--if-eyes-ink)'},
  {name: 'Words', room: 'the ticket office', paint: 'var(--if-words)', ink: 'var(--if-words-ink)'},
];

interface Talk {
  title: string;
  who: string;
  from: string;
  text: string;
  look: number;
}
/** One column of the map: a stop for everyone, or a choice of three. */
interface Column {
  time: string;
  talks: Talk[];
}
const talk = (title: string, who: string, from: string, text: string, look: number): Talk => ({title, who, from, text, look});
const LUNCH = 'Lunch';
const DAYS: {id: string; name: string; short: string; columns: Column[]}[] = [
  {
    id: 'thu', name: 'Thursday 8 October', short: 'Thursday',
    columns: [
      {time: '9:30', talks: [talk('What a door handle knows', 'Teresa Leal', 'Hardware, Porto', 'A good handle tells you to push before you have read the sign. Teresa has made nine hundred of them and brought twelve for you to hold.', 1)]},
      {time: '10:45', talks: [
        talk('Buttons you can find blind', 'Ama Boateng', 'Cockpits', 'Pilots reach for the right switch in smoke. Ama shows how shape, gap, and click do the work, and what a car screen gave up.', 7),
        talk('One pixel, nine arguments', 'Luca Ferri', 'Type and grids', 'A real thread from a real team about a single line. Luca reads all nine sides out loud, then says who was right.', 3),
        talk('Stop saying oops', 'Ida Holm', 'Bank apps', 'Someone has just lost their rent. Ida rewrites forty error messages with you in the room, live, on paper.', 11),
      ]},
      {time: '11:45', talks: [
        talk('Knobs came back', 'Ravi Nair', 'Synths and ovens', 'Every oven maker who took the knob away has put it back. Ravi has the sales figures and two of the ovens.', 5),
        talk('Colour after dark', 'Mina Park', 'Night buses', 'Your palette was chosen at noon. Mina takes it onto a night bus and measures what is left.', 14),
        talk('Names for things that move', 'Otto Lindqvist', 'Design systems', 'Drawer, sheet, tray, panel. Four teams, one object, and a glossary that ended a two-year fight.', 9),
      ]},
      {time: '12:45', talks: [talk(LUNCH, 'Sardines, or not sardines', 'The yard', 'Long tables outside if it is dry, inside the 1936 tram if it is not. Tell the kitchen what you cannot eat when you book.', 0)]},
      {time: '14:00', talks: [
        talk('Phones in wet hands', 'Grace Owusu', 'Fish markets', 'Ice, scales, gloves, and a payment to take. Grace tested one checkout on eleven fish stalls and threw most of it out.', 16),
        talk('Charts for a full train', 'Paulo Neves', 'Newspapers', 'You have one hand, a small screen, and forty seconds. Paulo draws a budget that survives it.', 6),
        talk('The shortest error', 'Yara Haddad', 'Developer tools', 'Three words can save an hour or cost one. Yara has read eleven thousand of them and kept a list.', 13),
      ]},
      {time: '15:00', talks: [
        talk('Nobody swipes that way', 'Chen Wu', 'Gestures', 'Chen filmed two hundred thumbs. Very few of them do what the guidelines say, and the left-handed ones have given up.', 2),
        talk('Motion you never notice', 'Sofia Brandt', 'Film titles', 'If someone praises the animation, it was too long. Sofia cuts one down frame by frame until nobody claps.', 8),
        talk('Talking to a lift', 'Nils Aune', 'Voice', 'It has four words and no screen. Nils on writing for a machine that people only speak to when it is late.', 10),
      ]},
      {time: '16:15', talks: [talk('All of this broke once', 'Marta Reis', 'Runs the depot', 'Marta keeps ninety-year-old trams running. She ends the day with the drawer of parts that failed, and what each one taught.', 4)]},
    ],
  },
  {
    id: 'fri', name: 'Friday 9 October', short: 'Friday',
    columns: [
      {time: '9:30', talks: [talk('The machine that won', 'Jorge Pinto', 'Lisbon metro', 'Six ticket machines, one station, four weeks. Jorge let the queue decide, and it chose the ugliest.', 12)]},
      {time: '10:45', talks: [
        talk('Gloves, hooks, one thumb', 'Leila Amari', 'Prosthetics', 'Leila designs for hands that are not in the drawings. She will change how you think about a corner.', 17),
        talk('Icons nobody agrees on', 'Tom Ashby', 'Signs', 'What does a cloud mean to you? Tom asked three thousand people and has bad news about yours.', 15),
        talk('Right to left, properly', 'Noa Levi', 'Languages', 'It is more than turning the page round. Noa flips a real app on stage and finds what breaks.', 19),
      ]},
      {time: '11:45', talks: [
        talk('A remote for my father', 'Kenji Mori', 'Television', 'Fifty-two buttons went down to five. His father uses three. Kenji on the two he argued for.', 18),
        talk('Dark mode, the last tenth', 'Ada Nowak', 'Colour systems', 'The first nine tenths take a day. Ada covers shadows, photos, maps, and the logo nobody asked about.', 20),
        talk('Legal text people finish', 'Rosa Vidal', 'Contracts', 'Rosa is a lawyer who counts how far people read. Her best contract is one page and it held up in court.', 21),
      ]},
      {time: '12:45', talks: [talk(LUNCH, 'Soup on the moving tram', 'The yard', 'The 1936 tram goes round the block while you eat. It is slow, and the soup is served in mugs for a reason.', 0)]},
      {time: '14:00', talks: [
        talk('Typing on glass at sea', 'Finn Dale', 'Boats', 'The floor moves, the screen is wet, and it matters. Finn on targets the size of a biscuit.', 22),
        talk('Maps without north', 'Zuri Okeke', 'Wayfinding', 'People turn the map, so the map should turn first. Zuri rebuilt a hospital around that idea.', 23),
        talk('Say it, then show it', 'Hugo Blanc', 'Radio', 'Hugo spent ten years explaining pictures to people who could not see them. Your alt text can do better.', 24),
      ]},
      {time: '15:00', talks: [
        talk('A buzz for two cents', 'Priya Sen', 'Cheap phones', 'You do not need the good motor. Priya makes a bad one feel like a click, using only timing.', 25),
        talk('Drawing with tables', 'Emil Sand', 'Spreadsheets', 'Emil has never opened a drawing app. He makes everything in cells, and it is annoyingly good.', 26),
        talk('Goodbye screens', 'Anouk Roy', 'How things end', 'You planned the welcome for a month. Anouk plans the last screen, for the day someone leaves.', 27),
      ]},
      {time: '16:15', talks: [talk('Questions from the back', 'All 27 speakers', 'The yard', 'Everyone sits on the steps and answers what you wrote on the cards. Then somebody opens the good wine.', 28)]},
    ],
  },
];
const SPEAKERS = DAYS.flatMap((day, dayAt) => day.columns.flatMap((column, at) => column.talks.map((item, line) => ({dayAt, at, line: column.talks.length === 3 ? (line as LineAt) : null, who: item.who, title: item.title})))).filter(item => item.title !== LUNCH && !item.who.startsWith('All'));

type TicketId = 'both' | 'one' | 'student';
const TICKETS: Record<TicketId, {label: string; price: number; left: number; note: string}> = {
  both: {label: 'Both days', price: 420, left: 61, note: 'Everything, with lunch twice and the wine at the end.'},
  one: {label: 'One day', price: 240, left: 118, note: 'The day you are looking at on the map, with lunch.'},
  student: {label: 'Student', price: 90, left: 14, note: 'Both days. Bring anything with your name and a school on it.'},
};

interface Start {
  id: string;
  name: string;
  walk: number;
  tram: string;
  ride: number;
  text: string;
  /** Height above the river along the walk, in metres. */
  hills: number[];
}
const STARTS: Start[] = [
  {id: 'baixa', name: 'Baixa', walk: 52, tram: 'Tram 15', ride: 16, text: 'Flat the whole way, beside the river. Walk it once and have a coffee in Santos.', hills: [6, 6, 7, 8, 9, 8, 7, 9, 12, 11, 9, 10, 12]},
  {id: 'alfama', name: 'Alfama', walk: 71, tram: 'Tram 28, then 15', ride: 34, text: 'Pretty and steep. The 28 is full after nine, so leave early or stand on the step like everyone else.', hills: [48, 40, 26, 12, 7, 6, 8, 9, 8, 10, 12, 10, 12]},
  {id: 'graca', name: 'Graça', walk: 84, tram: 'Tram 28, then 15', ride: 41, text: 'You start on the highest hill in the city. Going is easy. Coming home is the talk nobody gave.', hills: [84, 78, 61, 44, 22, 9, 7, 8, 11, 9, 10, 11, 12]},
  {id: 'principe', name: 'Príncipe Real', walk: 46, tram: 'Tram 25', ride: 19, text: 'Down one valley, up the next, down again. The 25 was built for exactly this.', hills: [72, 64, 41, 24, 30, 52, 58, 49, 33, 20, 12, 10, 12]},
  {id: 'belem', name: 'Belém', walk: 38, tram: 'Tram 15', ride: 11, text: 'Flat, with the bridge over your head. Buy the custard tarts before nine or not at all.', hills: [5, 5, 6, 6, 7, 6, 8, 7, 8, 9, 10, 11, 12]},
];

const SMALL_PRINT = [
  {title: 'If you cannot come', text: 'Full refund until 1 September. After that, give your ticket to anyone and tell us their name.'},
  {title: 'If you cannot hear or see it', text: 'Live captions in Portuguese and English, a sign interpreter on every line, and front seats on request.'},
  {title: 'If it is too much', text: 'The driver’s room is kept dark and quiet all day. Nobody will ask you what you do.'},
  {title: 'If someone is unkind', text: 'Tell anyone in a yellow cap. They will act that hour, and you will not have to explain it twice.'},
];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#15161A, #F5F3EC)',
  '--color-text-accent': 'light-dark(#15161A, #F5F3EC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #15161A)',
  '--color-accent-muted': 'light-dark(rgba(21, 22, 26, 0.08), rgba(245, 243, 236, 0.14))',
  '--color-neutral': 'light-dark(rgba(21, 22, 26, 0.08), rgba(245, 243, 236, 0.14))',
  '--color-background-body': 'light-dark(#F5F3EC, #111216)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1E24)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1E24)',
  '--color-text-primary': 'light-dark(#15161A, #F5F3EC)',
  '--color-text-secondary': 'light-dark(#5B5B60, #A9A9AE)',
  '--color-border': 'light-dark(rgba(21, 22, 26, 0.17), rgba(245, 243, 236, 0.18))',
  '--text-label-size': '15px',
  '--if-hands': 'light-dark(#FFBE0B, #FFC933)',
  '--if-eyes': 'light-dark(#DB2F17, #FF7358)',
  '--if-eyes-ink': 'light-dark(#FFFFFF, #2A0600)',
  '--if-words': 'light-dark(#2150D8, #7FA5FF)',
  '--if-words-ink': 'light-dark(#FFFFFF, #03113A)',
  '--if-all': 'light-dark(#15161A, #F5F3EC)',
  '--if-all-ink': 'light-dark(#F5F3EC, #15161A)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const UPRIGHT = '@media (max-width: 1239px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--color-background-body)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 20, fontWeight: 680, letterSpacing: '-0.035em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {overflow: 'hidden', paddingBlockStart: {default: 20, [PHONE]: 10}},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 360px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 14, alignItems: 'end'},
  h1: {margin: 0, marginInlineStart: {default: -10, [PHONE]: -4}, color: 'inherit', fontSize: {default: 'clamp(150px, 14.2vw, 204px)', [STACK]: 'clamp(82px, 21.500vw, 170px)'}, lineHeight: 0.86, fontWeight: 660, letterSpacing: '-0.078em'},
  when: {margin: 0, color: 'inherit', fontSize: {default: 27, [PHONE]: 24}, lineHeight: 1.18, fontWeight: 620, letterSpacing: '-0.035em'},
  lede: {margin: 0, marginBlockStart: 8, fontSize: 17, lineHeight: '26px', textWrap: 'pretty', maxWidth: 520},
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 32, rowGap: 16, marginBlockStart: {default: 36, [PHONE]: 26}},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 26, rowGap: 4},
  legendItem: {display: 'flex', alignItems: 'center', gap: 9},
  swatch: {width: 26, height: 10, borderRadius: 5, flexShrink: 0},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- the map, across ----
  map: {position: 'relative', width: 1200, height: 464, marginBlockStart: 20},
  rails: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, overflow: 'visible', pointerEvents: 'none'},
  route: {transitionProperty: 'd', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.2, 1)'},
  tram: {transitionProperty: 'transform', transitionDuration: {default: '700ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.45, 0, 0.2, 1)'},
  time: {position: 'absolute', insetBlockStart: 0, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  stop: {
    position: 'absolute',
    display: 'block',
    padding: 0,
    paddingBlockStart: 40,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontSize: 16,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 4,
  },
  stopTitle: {display: 'block', fontWeight: 620, letterSpacing: '-0.015em', textDecorationLine: {default: 'none', ':is(button:hover > *)': 'underline'}, textDecorationThickness: 2, textUnderlineOffset: 3},
  stopWho: {display: 'block', color: 'var(--color-text-secondary)', fontSize: 15},
  stopOff: {color: 'var(--color-text-secondary)'},
  stopTitleOff: {fontWeight: 500},

  // ---- the map, down ----
  mapDown: {position: 'relative', marginBlockStart: 24, marginBlockEnd: 36},
  row: {position: 'absolute', insetInlineStart: 86, insetInlineEnd: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingBlockStart: 0, fontSize: 18, lineHeight: '23px'},
  rowText: {display: 'block', gridRow: '1 / 3', gridColumn: 2, alignSelf: 'center', color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '23px', textWrap: 'pretty'},
  rowWide: {display: 'grid', gridTemplateColumns: '290px minmax(0, 1fr)', alignContent: 'center', columnGap: 28},

  // ---- the stop ----
  here: {overflow: 'hidden', transitionProperty: 'background-color', transitionDuration: '400ms'},
  hereIn: {display: 'grid', gridTemplateColumns: {default: '264px minmax(0, 1fr) auto', [STACK]: '200px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: {default: 56, [STACK]: 32}, rowGap: 16, alignItems: 'end'},
  bust: {display: 'block', width: {default: '100%', [PHONE]: 190}, height: 'auto', marginBlockStart: {default: 40, [PHONE]: 26}, order: {default: 0, [PHONE]: 2}},
  hereText: {paddingBlock: {default: 56, [PHONE]: 32}, paddingBlockEnd: {default: 56, [PHONE]: 0}, alignSelf: 'center'},
  hereTitle: {margin: 0, marginBlock: 6, color: 'inherit', fontSize: {default: 56, [PHONE]: 39}, lineHeight: 1, fontWeight: 620, letterSpacing: '-0.057em', textWrap: 'balance'},
  hereBody: {margin: 0, marginBlockStart: 14, color: 'inherit', fontSize: 19, lineHeight: '29px', maxWidth: 580, minHeight: {default: 87, [PHONE]: 145}, textWrap: 'pretty'},
  hereNav: {display: 'flex', gap: 8, paddingBlockEnd: {default: 56, [PHONE]: 32}, gridColumn: {default: 'auto', [STACK]: '1 / -1'}, order: {default: 0, [PHONE]: 1}},
  sum: {paddingBlock: 18, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 64, [PHONE]: 42}, lineHeight: 0.98, fontWeight: 630, letterSpacing: '-0.06em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 16, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', maxWidth: 480, textWrap: 'pretty'},

  // ---- speakers ----
  names: {margin: 0, marginBlockStart: {default: 36, [PHONE]: 24}, padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', columnGap: {default: 26, [PHONE]: 16}, rowGap: {default: 10, [PHONE]: 6}},
  name: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontSize: {default: 46, [STACK]: 38, [PHONE]: 27},
    lineHeight: 1.24,
    fontWeight: 580,
    letterSpacing: '-0.052em',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    backgroundImage: 'linear-gradient(var(--line), var(--line))',
    backgroundRepeat: 'no-repeat',
    backgroundPosition: {default: '0 94%', [PHONE]: '0 100%'},
    backgroundSize: {default: '100% 6px', [PHONE]: '100% 4px', ':hover': '100% 88%'},
    transitionProperty: 'background-size, color',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
  },
  nameInk: {color: {default: 'inherit', ':hover': 'var(--line-ink)'}},

  // ---- ticket ----
  buy: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 400px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 40, alignItems: 'center', marginBlockStart: {default: 44, [PHONE]: 28}},
  form: {display: 'grid', gap: 18},
  cta: {height: 48, paddingInline: 24, fontSize: 17},
  ticket: {position: 'relative', borderRadius: 10, backgroundColor: '#FFBE0B', color: '#1B1400', transitionProperty: 'transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1.4, 0.4, 1)', transform: 'rotate(-1.500deg)', maskImage: 'radial-gradient(circle 9px at 0 50%, transparent 98%, #000 100%), radial-gradient(circle 9px at 100% 50%, transparent 98%, #000 100%)', maskSize: '51% 27px', maskPosition: '0 0, 100% 0', maskRepeat: 'repeat-y'},
  ticketPunched: {transform: 'rotate(1.200deg)'},
  ticketTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, paddingInline: {default: 40, [PHONE]: 26}, paddingBlockStart: {default: 30, [PHONE]: 22}},
  ticketName: {paddingInline: {default: 40, [PHONE]: 26}, fontSize: {default: 68, [PHONE]: 42}, lineHeight: 1.05, fontWeight: 640, letterSpacing: '-0.062em', marginBlockStart: {default: 18, [PHONE]: 12}, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  ticketRoute: {display: 'block', width: '100%', height: 'auto', marginBlock: {default: 14, [PHONE]: 8}},
  ticketFoot: {display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 16, marginInline: {default: 40, [PHONE]: 26}, paddingBlock: {default: '16px 26px', [PHONE]: '12px 20px'}, borderBlockStartWidth: 2, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'rgba(27, 20, 0, 0.4)'},
  ticketPrice: {fontSize: {default: 46, [PHONE]: 34}, lineHeight: 1, fontWeight: 640, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  ticketLong: {fontSize: {default: 42, [PHONE]: 22}, lineHeight: {default: '71px', [PHONE]: '44px'}},
  punch: {position: 'absolute', insetInlineEnd: {default: 214, [PHONE]: 26}, insetBlockEnd: {default: 32, [PHONE]: 'auto'}, insetBlockStart: {default: 'auto', [PHONE]: 56}, width: {default: 40, [PHONE]: 28}, height: {default: 40, [PHONE]: 28}, borderRadius: 20, backgroundColor: 'var(--color-background-body)'},

  // ---- hills ----
  hills: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 500px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 24, alignItems: 'end'},
  starts: {display: 'flex', flexWrap: 'wrap', gap: 4, marginInlineStart: -12, marginBlockStart: 24},
  hillText: {margin: 0, fontSize: 18, lineHeight: '28px', minHeight: {default: 56, [PHONE]: 84}, textWrap: 'pretty'},
  pair: {display: 'flex', gap: 44, marginBlockStart: 14},
  big: {fontSize: 44, lineHeight: 1.05, fontWeight: 620, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  hillArt: {display: 'block', width: '100%', height: {default: 350, [PHONE]: 270}, marginBlockStart: {default: 0, [PHONE]: 12}, overflow: 'visible'},
  hillPath: {transitionProperty: 'd', transitionDuration: {default: '520ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.2, 1)'},

  // ---- small print ----
  print: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 28, paddingBlockStart: 28, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)'},
  printTitle: {margin: 0, marginBlockEnd: 4, color: 'inherit', fontSize: 19, lineHeight: '26px', fontWeight: 640, letterSpacing: '-0.025em'},
  printText: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  footer: {marginBlockStart: {default: 104, [PHONE]: 72}},
  strips: {display: 'grid', height: 36, gridTemplateRows: 'repeat(3, minmax(0, 1fr))'},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, paddingBlock: 36, color: 'var(--color-text-secondary)', fontSize: 16},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 20},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= DRAWING THE ROUTE =============

interface Point {
  /** Along the day. */
  t: number;
  /** Which way across, at right angles to the day. */
  c: number;
}

/**
 * A line through every stop. It only changes line at a gate, the empty strip
 * just before a column, so it never runs through a stop you did not pick.
 */
function ride(stops: Point[], gates: number[], isDown: boolean): string {
  const at = (t: number, c: number) => (isDown ? \`\${c} \${t}\` : \`\${t} \${c}\`);
  let d = \`M\${at(stops[0].t, stops[0].c)}\`;
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1];
    const to = stops[i];
    const gate = gates[i];
    const way = Math.sign(to.c - from.c);
    // Every leg has the same commands, so the browser can move one into another.
    const r = Math.min(12, Math.abs(to.c - from.c) / 2);
    d += \`L\${at(gate - 12, from.c)}Q\${at(gate, from.c)} \${at(gate, from.c + way * r)}L\${at(gate, to.c - way * r)}Q\${at(gate, to.c)} \${at(gate + 12, to.c)}L\${at(to.t, to.c)}\`;
  }
  return d;
}

/** The number 28 kind, seen from the side. The wheels touch y 0. */
function Tram({k = 1}: {k?: number}) {
  return (
    <g transform={\`scale(\${k})\`}>
      <path d="M-4-42 8-54M-6-42h12" stroke="var(--color-text-primary)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="-15" cy="-4" r="4.500" fill="#15161A" stroke="var(--color-text-primary)" strokeWidth="1.500" />
      <circle cx="15" cy="-4" r="4.500" fill="#15161A" stroke="var(--color-text-primary)" strokeWidth="1.500" />
      <path d="M-34-8v-22c0-7 3-10 9-10h50c6 0 9 3 9 10v22Z" fill="#FFBE0B" stroke="var(--color-text-primary)" strokeWidth="2.500" />
      <path d="M-34-20h68v12h-68Z" fill="#FFFFFF" stroke="var(--color-text-primary)" strokeWidth="2.500" />
      <path d="M-28-34h11v10h-11ZM-13-34H-2v10h-11ZM2-34h11v10H2ZM17-34h11v10H17Z" fill="#15161A" />
      <circle cx="31" cy="-14" r="2.600" fill="#FFBE0B" stroke="#15161A" strokeWidth="1.500" />
    </g>
  );
}

const lineOf = (column: Column, route: LineAt[], at: number): LineAt => {
  // Columns 1, 2, 4 and 5 are choices. A shared stop keeps the line you are on.
  const slot = [0, 0, 1, 1, 2, 3, 3][at];
  return column.talks.length === 3 ? route[slot] : route[slot];
};
const SLOT_OF: Record<number, number> = {1: 0, 2: 1, 4: 2, 5: 3};

interface MapProps {
  columns: Column[];
  route: LineAt[];
  at: number;
  onPick: (at: number, line: LineAt | null) => void;
}

const ACROSS = [14, 194, 366, 534, 718, 888, 1056];
const ROWS = [80, 219, 358];

function StopMarks({points, picked, isDown}: {points: {t: number; c: number; line: number; at: number}[]; picked: LineAt[]; isDown: boolean}) {
  return (
    <>
      {points.map(point => {
        const isOn = picked[SLOT_OF[point.at]] === point.line;
        const [x, y] = isDown ? [point.c, point.t] : [point.t, point.c];
        return <circle key={\`\${point.at}-\${point.line}\`} cx={x} cy={y} r={isDown ? 7.500 : 10} fill="var(--color-background-body)" stroke={isOn ? 'var(--color-text-primary)' : LINES[point.line].paint} strokeWidth={isDown ? 4.500 : 6} />;
      })}
    </>
  );
}

function MapAcross({columns, route, at, onPick}: MapProps) {
  const stops = columns.map((column, i) => ({t: ACROSS[i], c: ROWS[lineOf(column, route, i)]}));
  const gates = ACROSS.map(x => x - 28);
  const points = columns.flatMap((column, i) => (column.talks.length === 3 ? ROWS.map((c, line) => ({t: ACROSS[i], c, line, at: i})) : []));
  return (
    <div {...stylex.props(s.map)}>
      <svg width="1200" height="464" aria-hidden {...stylex.props(s.rails)}>
        {LINES.map((line, i) => (
          <path key={line.name} d={\`M-1200 \${ROWS[i]}H2600\`} stroke={line.paint} strokeWidth="12" />
        ))}
        <path d={ride(stops, gates, false)} fill="none" stroke="var(--color-background-body)" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.route)} />
        <path d={ride(stops, gates, false)} fill="none" stroke="var(--color-text-primary)" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.route)} />
        {columns.map((column, i) => column.talks.length === 1 && <rect key={column.time} x={ACROSS[i] - 14} y={ROWS[0] - 14} width="28" height={ROWS[2] - ROWS[0] + 28} rx="14" fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth="6" />)}
        <StopMarks points={points} picked={route} isDown={false} />
        <g style={{transform: \`translate(\${stops[at].t}px, \${stops[at].c - 11}px)\`}} {...stylex.props(s.tram)}>
          <Tram k={0.8} />
        </g>
      </svg>
      {columns.map((column, i) => {
        const isShared = column.talks.length === 1;
        return (
          <div key={column.time}>
            <span style={{insetInlineStart: ACROSS[i] + (isShared ? -14 : -10)}} {...stylex.props(s.time)}>
              {column.time}
            </span>
            {column.talks.map((item, line) => {
              const isOff = !isShared && route[SLOT_OF[i]] !== line;
              const isHere = at === i && !isOff;
              return (
                <button
                  key={item.title}
                  type="button"
                  aria-pressed={!isOff}
                  aria-current={isHere ? 'step' : undefined}
                  onClick={() => onPick(i, isShared ? null : (line as LineAt))}
                  style={isShared ? {insetInlineStart: ACROSS[i] + 26, insetBlockStart: ROWS[0] - 20, width: 112} : {insetInlineStart: ACROSS[i] - 10, insetBlockStart: ROWS[line] - 20, width: 136}}
                  {...stylex.props(s.stop, isOff && s.stopOff)}
                >
                  <span {...stylex.props(s.stopTitle, isOff && s.stopTitleOff)}>{item.title}</span>
                  <span {...stylex.props(s.stopWho)}>{item.who}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const RAILS = [12, 38, 64];
const ROW_TALL = 66;
const GAP = 34;

function MapDown({columns, route, at, onPick}: MapProps) {
  const isWide = useMediaQuery('(min-width: 760px)');
  // Where each row starts, with a gap before every column for changing line.
  const tops: number[] = [];
  let y = 0;
  for (const column of columns) {
    tops.push(y);
    y += column.talks.length * ROW_TALL + GAP;
  }
  const tall = y - GAP;
  const middle = (i: number, line: number) => tops[i] + line * ROW_TALL + ROW_TALL / 2;
  const stops = columns.map((column, i) => ({t: middle(i, column.talks.length === 3 ? route[SLOT_OF[i]] : 0), c: RAILS[lineOf(column, route, i)]}));
  const gates = tops.map(top => top - GAP / 2);
  const points = columns.flatMap((column, i) => (column.talks.length === 3 ? RAILS.map((c, line) => ({t: middle(i, line), c, line, at: i})) : []));
  return (
    <div style={{height: tall}} {...stylex.props(s.mapDown)}>
      <svg width="80" height={tall} aria-hidden {...stylex.props(s.rails)}>
        {LINES.map((line, i) => (
          <path key={line.name} d={\`M\${RAILS[i]} -24V\${tall + 200}\`} stroke={line.paint} strokeWidth="7" />
        ))}
        <path d={ride(stops, gates, true)} fill="none" stroke="var(--color-background-body)" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.route)} />
        <path d={ride(stops, gates, true)} fill="none" stroke="var(--color-text-primary)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.route)} />
        {columns.map((column, i) => column.talks.length === 1 && <rect key={column.time} x={RAILS[0] - 10} y={middle(i, 0) - 10} width={RAILS[2] - RAILS[0] + 20} height="20" rx="10" fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth="4.500" />)}
        <StopMarks points={points} picked={route} isDown />
        <g style={{transform: \`translate(\${stops[at].c}px, \${stops[at].t - 4}px)\`}} {...stylex.props(s.tram)}>
          <Tram k={0.6} />
        </g>
      </svg>
      {columns.flatMap((column, i) =>
        column.talks.map((item, line) => {
          const isShared = column.talks.length === 1;
          const isOff = !isShared && route[SLOT_OF[i]] !== line;
          return (
            <button key={item.title} type="button" aria-pressed={!isOff} onClick={() => onPick(i, isShared ? null : (line as LineAt))} style={{insetBlockStart: tops[i] + line * ROW_TALL, height: ROW_TALL}} {...stylex.props(s.stop, s.row, isWide && s.rowWide, isOff && s.stopOff)}>
              <span {...stylex.props(s.stopTitle, isOff && s.stopTitleOff)}>{item.title}</span>
              <span {...stylex.props(s.stopWho, s.num)}>
                {column.time}, {item.who}
              </span>
              {isWide && <span {...stylex.props(s.rowText)}>{item.text.slice(0, item.text.search(/[.?] /) + 1)}</span>}
            </button>
          );
        }),
      )}
    </div>
  );
}

// ============= WHO IS TALKING =============

const SKIN = ['#EFC3A0', '#7B4B30', '#D29A70', '#5C3825', '#F4D3BC', '#B87D55'];
const HAIR = ['#1C1512', '#6E3B1E', '#D8A24A', '#8C8E95', '#2F2347', '#B4502C'];

function Hair({kind, fill}: {kind: number; fill: string}) {
  switch (kind) {
    case 0:
      return <path d="M82 118c-6-50 16-78 60-78s66 28 60 78c-6-22-14-34-24-40-26 8-52 6-70-4-12 10-20 22-26 44Z" fill={fill} />;
    case 1:
      return (
        <g fill={fill}>
          {[[92, 92, 24], [104, 62, 26], [134, 42, 28], [168, 48, 27], [190, 76, 25], [196, 106, 19], [88, 118, 17]].map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case 2:
      return <path d="M78 190c-10-90 4-150 64-150s74 60 64 150c-10 4-20 4-26 0 10-40 10-76 0-104h-76c-10 28-10 64 0 104-6 4-16 4-26 0Z" fill={fill} />;
    case 3:
      return (
        <g fill={fill}>
          <circle cx="142" cy="30" r="25" />
          <path d="M82 122c-8-52 16-82 60-82s68 30 60 82c-8-28-24-46-60-46s-52 18-60 46Z" />
        </g>
      );
    case 4:
      return <path d="M88 104c0-34 20-58 54-58s54 24 54 58ZM84 104h134c10 0 10 14 0 14H84Z" fill={fill} />;
    default:
      return <path d="M84 116c-4-22 0-34 8-40-2 14 2 24 0 40ZM200 116c4-22 0-34-8-40 2 14-2 24 0 40Z" fill={fill} />;
  }
}

/** Each speaker wears the next line's colour, so they stand out from their own. */
const SHIRTS = ['#2150D8', '#FFBE0B', '#DB2F17'];

function Bust({look, shirt}: {look: number; shirt: string}) {
  const skin = SKIN[look % 6];
  const hair = HAIR[(look * 5 + 1) % 6];
  const kind = (look * 7 + 2) % 6;
  const hasBeard = kind === 5 || look % 7 === 3;
  return (
    <svg viewBox="0 0 284 330" aria-hidden {...stylex.props(s.bust)}>
      <path d="M118 176h48v60h-48Z" fill={skin} />
      <path d="M118 196c14 12 34 12 48 0v16c-14 12-34 12-48 0Z" fill="#000000" opacity="0.15" />
      <path d="M12 336c0-84 32-120 104-128 12 18 40 18 52 0 72 8 104 44 104 128Z" fill={shirt} />
      <ellipse cx="142" cy="126" rx="54" ry="66" fill={skin} />
      <circle cx="88" cy="132" r="10" fill={skin} />
      <circle cx="196" cy="132" r="10" fill={skin} />
      {hasBeard && <path d="M88 132c0 50 22 74 54 74s54-24 54-74c-8 18-18 24-30 20-14-5-34-5-48 0-12 4-22-2-30-20Z" fill={hair} />}
      <Hair kind={kind} fill={hair} />
      <circle cx="122" cy="126" r="5.500" fill="#15110E" />
      <circle cx="164" cy="126" r="5.500" fill="#15110E" />
      <path d="M144 130c-3 10-7 14-2 18h7" stroke="#15110E" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.45" />
      <path d={look % 3 === 0 ? 'M126 168q17 13 34 0' : 'M130 169q14 5 28-1'} stroke={hasBeard ? '#FFF3EA' : '#15110E'} strokeWidth="4" strokeLinecap="round" fill="none" />
      {look % 4 === 1 && <path d="M100 126a22 21 0 1 0 44 0a22 21 0 1 0 -44 0ZM144 126a22 21 0 1 0 44 0a22 21 0 1 0 -44 0Z" fill="none" stroke="#15110E" strokeWidth="4" />}
      {look % 5 === 2 && <path d="M80 150a7 7 0 1 0 14 0a7 7 0 1 0 -14 0ZM190 150a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z" fill="#FFBE0B" />}
    </svg>
  );
}

/** Lunch does not have a face, so it gets a tin. */
function Tin() {
  return (
    <svg viewBox="0 0 284 330" aria-hidden {...stylex.props(s.bust)}>
      <path d="M22 116c0-18 10-28 28-28h184c18 0 28 10 28 28v170c0 18-10 28-28 28H50c-18 0-28-10-28-28Z" fill="#DB2F17" />
      <path d="M40 124c0-12 6-18 18-18h168c12 0 18 6 18 18v154c0 12-6 18-18 18H58c-12 0-18-6-18-18Z" fill="#FFE7AE" />
      <path d="M22 100C16 60 40 34 76 36h132c36-2 60 24 54 64-6-14-16-20-30-20H52c-14 0-24 6-30 20Z" fill="#C9CDD2" />
      <circle cx="142" cy="60" r="11" fill="none" stroke="#7B8087" strokeWidth="6" />
      {[142, 200, 258].map((y, i) => (
        <g key={y} transform={i === 1 ? \`translate(284 \${y}) scale(-1 1)\` : \`translate(0 \${y})\`}>
          <path d="M56 0c18-28 92-32 138-4l32-20c-6 14-6 34 0 48l-32-20C148 32 74 28 56 0Z" fill="#6F8FA6" />
          <path d="M66 6c30 16 84 18 124 0-44 26-100 22-124 0Z" fill="#E6EEF2" />
          <circle cx="80" cy="-4" r="4.500" fill="#15161A" stroke="var(--color-text-primary)" strokeWidth="1.500" />
          <path d="M102-16c8 10 8 20 0 32" stroke="#4E6A7E" strokeWidth="3.500" fill="none" />
        </g>
      ))}
    </svg>
  );
}

// ============= TICKET =============

const TICKET_ROWS = [26, 60, 94];

/** The same route as the map, small, in ink on the ticket. */
function TicketRoute({days}: {days: {columns: Column[]; route: LineAt[]}[]}) {
  const wide = 640 / days.length;
  return (
    <svg viewBox="0 0 640 120" aria-hidden {...stylex.props(s.ticketRoute)}>
      <g stroke="#1B1400" strokeWidth="4" opacity="0.22">
        {TICKET_ROWS.map(y => (
          <path key={y} d={\`M0 \${y}H640\`} />
        ))}
      </g>
      {days.map(({columns, route}, dayAt) => {
        const step = (wide - 72) / 6;
        const stops = columns.map((column, i) => ({t: dayAt * wide + 36 + i * step, c: TICKET_ROWS[lineOf(column, route, i)]}));
        return (
          <g key={dayAt}>
            <path d={ride(stops, stops.map(stop => stop.t - step / 2), false)} stroke="#1B1400" strokeWidth="9" strokeLinecap="round" fill="none" />
            {stops.map((stop, i) => (
              <circle key={i} cx={stop.t} cy={stop.c} r="7" fill="#FFBE0B" stroke="#1B1400" strokeWidth="4" />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Tickets({dayAt, routes}: {dayAt: number; routes: LineAt[][]}) {
  const [kind, setKind] = useState<TicketId>('both');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{name?: string; email?: string}>({});
  const [isPunched, setPunched] = useState(false);
  const picked = TICKETS[kind];
  const days = kind === 'one' ? [dayAt] : [0, 1];
  const isLong = name.trim().length > 15;
  const left = picked.left - (isPunched ? 1 : 0);
  const submit = () => {
    const next = {
      name: name.trim() === '' ? 'Enter the name for your badge' : undefined,
      email: /^\\S+@\\S+\\.\\S+$/.test(email.trim()) ? undefined : email.trim() === '' ? 'Enter your email' : 'That address is missing something',
    };
    setErrors(next);
    if (!next.name && !next.email) setPunched(true);
  };
  return (
    <div {...stylex.props(s.buy)}>
      {isPunched ? (
        <div role="status" {...stylex.props(s.form)}>
          <h3 {...stylex.props(s.when)}>See you on {DAYS[days[0]].short}, {name.trim().split(/\\s+/)[0]}</h3>
          <span>We sent the ticket to {email.trim()}. Change your route any time before the doors open and the ticket follows.</span>
          <div>
            <Button size="lg" variant="secondary" label="Get another" onClick={() => {
              setPunched(false);
              setName('');
              setEmail('');
            }} />
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.form)}>
          <div>
            <SegmentedControl label="Ticket" size="lg" layout="fill" value={kind} onChange={value => setKind(value as TicketId)}>
              {(Object.keys(TICKETS) as TicketId[]).map(id => (
                <SegmentedControlItem key={id} value={id} label={TICKETS[id].label} />
              ))}
            </SegmentedControl>
            <p style={{marginBlockStart: 12}} {...stylex.props(s.printText)}>
              {picked.note}
            </p>
          </div>
          <TextInput
            size="lg"
            label="Your name"
            value={name}
            onChange={value => {
              setName(value);
              setErrors({});
            }}
            status={errors.name ? {type: 'error', message: errors.name} : undefined}
            width="100%"
          />
          <TextInput
            size="lg"
            type="email"
            label="Your email"
            value={email}
            onChange={value => {
              setEmail(value);
              setErrors({});
            }}
            onEnter={submit}
            status={errors.email ? {type: 'error', message: errors.email} : undefined}
            width="100%"
          />
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <Button variant="primary" label={\`Pay €\${picked.price}\`} onClick={submit} xstyle={s.cta} />
            <span {...stylex.props(s.quiet, s.num)}>{left} left</span>
          </div>
        </div>
      )}
      <div {...stylex.props(s.ticket, isPunched && s.ticketPunched)}>
        <div {...stylex.props(s.ticketTop)}>
          <span {...stylex.props(s.strong)}>Interface 2026</span>
          <span>{days.map(at => DAYS[at].short).join(' and ')}</span>
        </div>
        <div {...stylex.props(s.ticketName, isLong && s.ticketLong)}>{name.trim() || 'Your name'}</div>
        <TicketRoute days={days.map(at => ({columns: DAYS[at].columns, route: routes[at]}))} />
        <div {...stylex.props(s.ticketFoot)}>
          <span>
            {days.length * 6} talks, {days.length === 1 ? 'one lunch' : 'two lunches'}
            <br />
            Depósito de Santo Amaro
          </span>
          <span {...stylex.props(s.ticketPrice)}>€{picked.price}</span>
        </div>
        {isPunched && <span aria-hidden {...stylex.props(s.punch)} />}
      </div>
    </div>
  );
}

// ============= THE WAY THERE =============

function Hills() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [startId, setStartId] = useState('principe');
  const start = STARTS.find(item => item.id === startId) ?? STARTS[0];
  const wide = isPhone ? 350 : 1200;
  const tall = isPhone ? 270 : 350;
  const points = start.hills.map((height, i) => [(i / 12) * wide, tall - 58 - height * (isPhone ? 1.5 : 2.4)]);
  // Rounded slopes: each point is reached along the flat.
  const ground = points.slice(1).reduce((d, [x, y], i) => {
    const [px, py] = points[i];
    const half = (px + x) / 2;
    return \`\${d}C\${half} \${py.toFixed(1)} \${half} \${y.toFixed(1)} \${x.toFixed(1)} \${y.toFixed(1)}\`;
  }, \`M-1200 \${points[0][1].toFixed(1)}L0 \${points[0][1].toFixed(1)}\`);
  const end = points[12][1].toFixed(1);
  const climb = start.hills.reduce((sum, height, i) => sum + Math.max(0, height - (start.hills[i - 1] ?? height)), 0);
  // The tram stands on the last high point of the walk, where the ground is level.
  const top = start.hills.reduce((best, height, i) => (i > 3 && i < 8 && height >= start.hills[best] ? i : best), 4);
  const [tx, ty] = points[top];
  return (
    <>
      <div {...stylex.props(s.wrap, s.hills)}>
        <div>
          <h2 {...stylex.props(s.h2)}>Lisbon is not flat</h2>
          <div role="group" aria-label="Where you are staying" {...stylex.props(s.starts)}>
            {STARTS.map(item => {
              const isOn = item.id === startId;
              return <Button key={item.id} size="lg" variant={isOn ? 'primary' : 'ghost'} aria-pressed={isOn} label={item.name} onClick={() => setStartId(item.id)} />;
            })}
          </div>
        </div>
        <div aria-live="polite">
          <p {...stylex.props(s.hillText)}>{start.text}</p>
          <div {...stylex.props(s.pair)}>
            <div>
              <div {...stylex.props(s.big)}>{start.ride} min</div>
              <span {...stylex.props(s.quiet)}>{start.tram}</span>
            </div>
            <div>
              <div {...stylex.props(s.big)}>{start.walk} min</div>
              <span {...stylex.props(s.quiet)}>on foot, {climb} m up</span>
            </div>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.wrap)}>
        <svg viewBox={\`0 0 \${wide} \${tall}\`} preserveAspectRatio="xMidYMax meet" role="img" aria-label={\`The hills between \${start.name} and the depot\`} {...stylex.props(s.hillArt)}>
          <path d={\`\${ground}L2600 \${end}V\${tall + 200}H-1200Z\`} fill="var(--if-hands)" {...stylex.props(s.hillPath)} />
          <path d={\`\${ground}L2600 \${end}\`} fill="none" stroke="var(--color-text-primary)" strokeWidth={isPhone ? 5 : 7} {...stylex.props(s.hillPath)} />
          <g style={{transform: \`translate(\${tx}px, \${ty - 3}px)\`}} {...stylex.props(s.tram)}>
            <Tram k={isPhone ? 0.8 : 1.300} />
          </g>
          <g style={{transform: \`translateY(\${points[0][1]}px)\`}} {...stylex.props(s.tram)}>
            <path d="M10-3v-44" stroke="var(--color-text-primary)" strokeWidth="4" />
            <circle cx="10" cy="-52" r="10" fill="var(--if-eyes)" />
          </g>
          <g transform={\`translate(\${wide - (isPhone ? 60 : 104)} \${points[12][1]}) scale(\${isPhone ? 0.68 : 1.180})\`} fill="var(--color-text-primary)">
            <path d="M0 0v-46l22-16v16l22-16v16l22-16v16l22-16V0Z" />
            <path d="M12 0v-24h20V0ZM50 0v-24h20V0Z" fill="var(--color-background-body)" />
          </g>
          <g fontSize="17" fontWeight="650" fill="#1B1400">
            <text x="0" y={tall - 18}>
              {start.name}
            </text>
            <text x={wide} y={tall - 18} textAnchor="end">
              The depot
            </text>
          </g>
        </svg>
      </div>
    </>
  );
}

// ============= PAGE =============

function InterfaceMark() {
  return (
    <svg width="30" height="22" viewBox="0 0 30 22" fill="none" strokeWidth="4" aria-hidden>
      <path d="M0 3h30" stroke="var(--if-hands)" />
      <path d="M0 11h30" stroke="var(--if-eyes)" />
      <path d="M0 19h30" stroke="var(--if-words)" />
      <path d="M3 3h6c4 0 4 0 4 4v8c0 4 0 4 4 4h10" stroke="var(--color-text-primary)" strokeLinecap="round" />
    </svg>
  );
}

export default function ConferenceEventLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isUpright = useMediaQuery('(max-width: 1239px)');
  const [dayAt, setDayAt] = useState(0);
  const [routes, setRoutes] = useState<LineAt[][]>([[0, 1, 2, 1], [2, 0, 1, 0]]);
  const [at, setAt] = useState(1);
  const mapRef = useRef<HTMLDivElement>(null);
  const hereRef = useRef<HTMLElement>(null);
  const namesRef = useRef<HTMLElement>(null);
  const ticketRef = useRef<HTMLElement>(null);
  const hillRef = useRef<HTMLElement>(null);

  const day = DAYS[dayAt];
  const route = routes[dayAt];
  const column = day.columns[at];
  const isShared = column.talks.length === 1;
  const line = isShared ? null : LINES[route[SLOT_OF[at]]];
  const stop = isShared ? column.talks[0] : column.talks[route[SLOT_OF[at]]];
  const changes = route.filter((item, i) => i > 0 && item !== route[i - 1]).length;
  const paint = line?.paint ?? 'var(--if-all)';
  const ink = line?.ink ?? 'var(--if-all-ink)';

  const go = (ref: RefObject<HTMLElement | null>, block: ScrollLogicalPosition = 'start') => ref.current?.scrollIntoView({behavior: 'smooth', block});
  const pick = (next: number, picked: LineAt | null) => {
    setAt(next);
    if (picked !== null) setRoutes(now => now.map((item, i) => (i === dayAt ? item.map((old, slot) => (slot === SLOT_OF[next] ? picked : old)) : item)));
  };
  const visit = (speaker: (typeof SPEAKERS)[number]) => {
    setDayAt(speaker.dayAt);
    setAt(speaker.at);
    const {line: picked} = speaker;
    if (picked !== null) setRoutes(now => now.map((item, i) => (i === speaker.dayAt ? item.map((old, slot) => (slot === SLOT_OF[speaker.at] ? picked : old)) : item)));
    go(isUpright ? hereRef : mapRef);
  };
  const links = [
    {label: 'Speakers', onClick: () => go(namesRef)},
    {label: 'Getting there', onClick: () => go(hillRef)},
  ];
  // Buttons on a line's colour borrow that line's ink.
  const onLine = {backgroundColor: paint, color: ink, '--color-text-primary': ink, '--color-accent': ink, '--color-on-accent': paint, '--color-neutral': \`color-mix(in srgb, \${ink} 14%, transparent)\`} as CSSProperties;

  const dayPick = (
    <SegmentedControl
      label="Day"
      size="lg"
      value={day.id}
      onChange={value => {
        setDayAt(value === 'thu' ? 0 : 1);
        setAt(1);
      }}
    >
      {DAYS.map(item => (
        <SegmentedControlItem key={item.id} value={item.id} label={isPhone ? item.short : item.name} />
      ))}
    </SegmentedControl>
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <InterfaceMark />
                2026
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Tickets" onClick={() => go(ticketRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap)}>
                  <div {...stylex.props(s.heroIn)}>
                    <h1 {...stylex.props(s.h1)}>Interface</h1>
                    <div>
                      <p {...stylex.props(s.when)}>8 and 9 October in a tram depot in Lisbon</p>
                      <p {...stylex.props(s.lede)}>Talks about the parts people touch. Three rooms run at once, so press the stops you want and ride your own line.</p>
                    </div>
                  </div>
                  <div ref={mapRef} {...stylex.props(s.bar)}>
                    {dayPick}
                    <div {...stylex.props(s.legend)}>
                      {LINES.map(item => (
                        <span key={item.name} {...stylex.props(s.legendItem)}>
                          <span aria-hidden style={{backgroundColor: item.paint}} {...stylex.props(s.swatch)} />
                          <span>
                            <span {...stylex.props(s.strong)}>{item.name}</span>
                            {!isPhone && \`, \${item.room}\`}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                  {isUpright ? <MapDown columns={day.columns} route={route} at={at} onPick={pick} /> : <MapAcross columns={day.columns} route={route} at={at} onPick={pick} />}
                </div>
              </section>

              <section ref={hereRef} aria-label="This stop" style={onLine} {...stylex.props(s.here)}>
                <div {...stylex.props(s.wrap, s.hereIn)}>
                  {stop.title === LUNCH ? <Tin /> : <Bust key={stop.look} look={stop.look} shirt={isShared ? '#DB2F17' : SHIRTS[route[SLOT_OF[at]]]} />}
                  <div aria-live="polite" {...stylex.props(s.hereText)}>
                    <span {...stylex.props(s.num)}>
                      {column.time}, {line ? line.room : 'everyone together'}
                    </span>
                    <h2 {...stylex.props(s.hereTitle)}>{stop.title}</h2>
                    <span {...stylex.props(s.strong)}>
                      {stop.who}
                      {stop.title !== LUNCH && \`, \${stop.from}\`}
                    </span>
                    <p {...stylex.props(s.hereBody)}>{stop.text}</p>
                  </div>
                  <div {...stylex.props(s.hereNav)}>
                    <Button size="lg" variant="secondary" label="Stop before" isIconOnly isDisabled={at === 0} icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />} onClick={() => setAt(at - 1)} />
                    <Button size="lg" variant="primary" label="Next stop" isDisabled={at === 6} endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => setAt(at + 1)} />
                  </div>
                </div>
              </section>
              <div {...stylex.props(s.wrap)}>
                <div aria-live="polite" {...stylex.props(s.sum)}>
                  <span {...stylex.props(s.strong)}>Your {day.short}:</span> six talks and lunch. {changes === 0 ? 'You never change line, so you can keep one seat all day.' : \`You change line \${['', 'once', 'twice', 'three times'][changes]}, which is \${changes * 3} minutes on the stairs.\`}
                </div>
              </div>

              <section ref={namesRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Twenty-seven people, no panels</h2>
                <ul {...stylex.props(s.names)}>
                  {SPEAKERS.map(speaker => {
                    const own = speaker.line === null ? null : LINES[speaker.line];
                    return (
                      <li key={speaker.who}>
                        <button type="button" title={speaker.title} onClick={() => visit(speaker)} style={{'--line': own?.paint ?? 'var(--if-all)', '--line-ink': own?.ink ?? 'var(--if-all-ink)'} as CSSProperties} {...stylex.props(s.name, s.nameInk)}>
                          {speaker.who}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section ref={ticketRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Your ticket knows the way</h2>
                <Tickets dayAt={dayAt} routes={routes} />
              </section>

              <section ref={hillRef} style={{overflow: 'hidden'}} {...stylex.props(s.section)}>
                <Hills />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.print)}>
                  {SMALL_PRINT.map(item => (
                    <div key={item.title}>
                      <h3 {...stylex.props(s.printTitle)}>{item.title}</h3>
                      <p {...stylex.props(s.printText)}>{item.text}</p>
                    </div>
                  ))}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div aria-hidden {...stylex.props(s.strips)}>
                {LINES.map(item => (
                  <span key={item.name} style={{backgroundColor: item.paint}} />
                ))}
              </div>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Paid for by tickets, and by Papelaria Moderna, who print them.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['2025 films', 'Give a talk', 'Code of conduct', 'ola@interface.example'].map(link => (
                    <a key={link} href="#conference-event-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};