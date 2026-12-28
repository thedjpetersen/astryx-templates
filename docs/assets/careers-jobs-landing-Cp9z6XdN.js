var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Careers Jobs Landing — the jobs page for Longtable, 55 people who make
 * ordering software for independent restaurants.
 *
 * Frame: LayoutHeader (mark, links, open roles) | LayoutContent, one scrolling
 * page: a photograph of one team beside everyone at one table, the open
 * roles, what a year is worth, the room itself, how hiring goes, footer.
 *
 * The whole company sits at one long table and every open role is an empty
 * red chair. Press a chair to read the role, filter the list and the table
 * follows, apply and you are drawn into the seat with your name on the card.
 *
 * Responsive contract:
 * - >=1000px: the table runs edge to edge, roles show place and pay in line.
 * - 641-999px: the photograph moves under the words, the table wraps into more
 *   rows, the calculator stacks.
 * - <=640px: smaller seats, roles stack their facts, links move to a menu.
 *
 * Container policy: the table is a seating plan and the roles are rows that
 * open in place. The only dialog is the application.
 *
 * Fixture policy: fixed people, roles, and pay. Two local photographs; the
 * small faces on the seating plan are drawn from seeded parts. No clocks or
 * randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronDownIcon, MenuIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

type Team = 'engineering' | 'design' | 'support' | 'sales' | 'operations';
type Place = 'Chicago' | 'Lisbon' | 'Anywhere';
interface Role {
  id: string;
  title: string;
  team: Team;
  place: Place;
  low: number;
  high: number;
  about: string;
  first: string[];
}
const TEAMS: {id: Team; name: string}[] = [
  {id: 'engineering', name: 'Engineering'},
  {id: 'design', name: 'Design'},
  {id: 'support', name: 'Support'},
  {id: 'sales', name: 'Sales'},
  {id: 'operations', name: 'Operations'},
];
const ROLES: Role[] = [
  {
    id: 'payments', title: 'Payments engineer', team: 'engineering', place: 'Lisbon', low: 118, high: 148,
    about: 'Money moves through our tills forty thousand times on a Friday night. You keep each one right, and you make refunds boring.',
    first: ['Pair with Ines on the refund queue', 'Ship split bills for tables of ten', 'Own the Friday night dashboard'],
  },
  {
    id: 'kitchen', title: 'Kitchen screen engineer', team: 'engineering', place: 'Anywhere', low: 112, high: 142,
    about: 'Our screens hang above the grill. They have to work with wet hands, bad light, and no internet for an hour.',
    first: ['Spend two shifts in a real kitchen', 'Cut the start-up time in half', 'Make the offline mode honest'],
  },
  {
    id: 'reliability', title: 'Reliability engineer', team: 'engineering', place: 'Chicago', low: 135, high: 170,
    about: 'If we go down at dinner, two thousand restaurants go back to paper. You make sure they never learn where the paper is.',
    first: ['Run one planned failure each week', 'Halve the pages we send at night', 'Write the plan for New Year’s Eve'],
  },
  {
    id: 'menus', title: 'Staff engineer, menus', team: 'engineering', place: 'Anywhere', low: 165, high: 205,
    about: 'A menu sounds like a list. Then someone wants half and half, no onion, on a gluten-free base, before six. You own that.',
    first: ['Read every menu in the test set', 'Redraw how choices depend on choices', 'Teach the rest of us the new model'],
  },
  {
    id: 'product', title: 'Product designer', team: 'design', place: 'Lisbon', low: 98, high: 128,
    about: 'You design for people who have eleven plates in the air. Every tap you remove is a tap they get back.',
    first: ['Work the floor for one lunch', 'Redraw how a table moves', 'Test it with six tired waiters'],
  },
  {
    id: 'research', title: 'Field researcher', team: 'design', place: 'Chicago', low: 88, high: 112,
    about: 'You sit at the bar with a notebook and find out what we got wrong. Then you tell us, kindly, with photographs.',
    first: ['Visit twelve kitchens', 'Write down what they shout', 'Pick the three things we fix first'],
  },
  {
    id: 'evenings', title: 'Evening support lead', team: 'support', place: 'Chicago', low: 72, high: 90,
    about: 'Our phones are busiest when everyone else is eating. You lead the five people who answer them.',
    first: ['Take calls with the team', 'Fix the three questions we hear most', 'Plan the rota with them, not for them'],
  },
  {
    id: 'spanish', title: 'Setup guide, Spanish', team: 'support', place: 'Anywhere', low: 58, high: 74,
    about: 'You help an owner go from a shoebox of receipts to a working till in one afternoon, in Spanish and in English.',
    first: ['Set up ten restaurants', 'Rewrite the guide as you go', 'Record the videos we should have had'],
  },
  {
    id: 'partners', title: 'Restaurant partnerships', team: 'sales', place: 'Chicago', low: 84, high: 120,
    about: 'You walk in at three in the afternoon, when owners have ten minutes, and you do not waste them.',
    first: ['Walk one neighbourhood a week', 'Sign fifteen restaurants you would eat at', 'Say no to one that is wrong for us'],
  },
  {
    id: 'payroll', title: 'People and payroll', team: 'operations', place: 'Lisbon', low: 64, high: 82,
    about: 'Sixty-six people in nine countries expect to be paid on the last Thursday. You make that ordinary.',
    first: ['Run two payrolls with Odile', 'Tidy the leave policy into one page', 'Meet everyone at the table once'],
  },
  {
    id: 'hardware', title: 'Hardware buyer', team: 'operations', place: 'Anywhere', low: 76, high: 98,
    about: 'Tills, screens, printers, and a surprising number of cables. You buy the ones that survive soup.',
    first: ['Break one of everything we ship', 'Find a second printer supplier', 'Get repairs down to three days'],
  },
];

const PEOPLE: Record<Team, string[]> = {
  engineering: ['Ines', 'Kofi', 'Marta', 'Dae', 'Rui', 'Hana', 'Oskar', 'Leila', 'Tom', 'Priya', 'Beto', 'Sunniva', 'Ade', 'Yuki', 'Cal', 'Noor', 'Filipa', 'Grant', 'Vera'],
  design: ['Wren', 'Tomás', 'Aiko', 'Bea', 'Samir', 'Joan', 'Pim', 'Zola'],
  support: ['Rosa', 'Eddie', 'Mei', 'Lucho', 'Anya', 'Dom', 'Farah', 'Kit', 'Nia', 'Ola', 'Pedro', 'Tess'],
  sales: ['Marcus', 'Ivy', 'Raj', 'Elena', 'Bo', 'Carmen', 'Dov', 'Lila', 'Hugo'],
  operations: ['Odile', 'Greta', 'Sipho', 'Ana', 'Walt', 'Jun', 'Mabel'],
};
/** Which chair in each team is the empty one. */
const GAPS: Record<Team, number[]> = {engineering: [3, 9, 14, 19], design: [2, 7], support: [5, 11], sales: [4], operations: [1, 5]};

interface Seat {
  id: string;
  team: Team;
  name: string;
  roleId?: string;
  look: number;
}
const SEATS: Seat[] = TEAMS.flatMap(team => {
  const people = [...PEOPLE[team.id]];
  const open = ROLES.filter(role => role.team === team.id);
  return Array.from({length: people.length + open.length}, (_, i) => {
    const gap = GAPS[team.id].indexOf(i);
    const name = gap >= 0 ? '' : (people.shift() ?? '');
    return {id: \`\${team.id}-\${i}\`, team: team.id, name, roleId: gap >= 0 ? open[gap].id : undefined, look: (i * 37 + team.id.charCodeAt(0) * 59 + team.id.length * 101) % 997};
  });
});

const STEPS = [
  {day: 'Day 1', title: 'You write to us', text: 'A person reads it. You hear back within two working days, whatever the answer is.'},
  {day: 'Day 4', title: 'We talk for half an hour', text: 'With the person you would work for. They bring the pay, the bad parts, and time for your questions.'},
  {day: 'Day 8', title: 'You do some of the job', text: 'Three hours on a real problem with two of us. We pay $400 for it.'},
  {day: 'Day 12', title: 'We eat', text: 'Lunch at a restaurant that uses us, then an offer in writing the same day.'},
];
const HEALTH = [
  {id: 'me', label: 'Just me', value: 7_200},
  {id: 'partner', label: 'Two of us', value: 13_800},
  {id: 'family', label: 'Family', value: 19_400},
];
const usd = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;
const teamName = (id: Team) => TEAMS.find(team => team.id === id)?.name ?? '';

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#33206B, #CDBDFF)',
  '--color-text-accent': 'light-dark(#33206B, #CDBDFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1C1236)',
  '--color-accent-muted': 'light-dark(rgba(51, 32, 107, 0.1), rgba(205, 189, 255, 0.16))',
  '--color-neutral': 'light-dark(rgba(51, 32, 107, 0.09), rgba(230, 222, 255, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #140E26)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1536)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D1536)',
  '--color-text-primary': 'light-dark(#221640, #EFEAFC)',
  '--color-text-secondary': 'light-dark(#5F5579, #ADA3C6)',
  '--color-border': 'light-dark(rgba(34, 22, 64, 0.16), rgba(239, 234, 252, 0.17))',
  '--color-track': 'light-dark(rgba(34, 22, 64, 0.2), rgba(239, 234, 252, 0.24))',
  '--text-label-size': '15px',
  '--lt-room': 'light-dark(#DDD3F4, #251A47)',
  '--lt-chair': 'light-dark(#EE4327, #FF6A4C)',
  '--lt-chair-deep': 'light-dark(#B72B13, #C63B20)',
  '--lt-stop': 'light-dark(#B72B13, #FF9580)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const SNUG = '@media (max-width: 1199px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const sitDown = stylex.keyframes({from: {transform: 'translateY(26px)'}, to: {transform: 'translateY(0)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--lt-room)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 20, fontWeight: 680, letterSpacing: '-0.035em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {backgroundColor: 'var(--lt-room)', overflow: 'hidden', paddingBlockStart: {default: 44, [PHONE]: 18}, paddingBlockEnd: {default: 40, [PHONE]: 28}},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 0.78fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 24, alignItems: 'center'},
  heroWords: {display: 'grid', gap: {default: 26, [PHONE]: 16}},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 'clamp(76px, 7.8vw, 112px)', [STACK]: 88, [PHONE]: 58}, lineHeight: 0.92, fontWeight: 640, letterSpacing: '-0.068em', textWrap: 'balance'},
  lede: {margin: 0, color: 'inherit', fontSize: 18, lineHeight: '28px', maxWidth: 480, textWrap: 'pretty'},
  red: {color: 'var(--lt-stop)', fontWeight: 650},

  shot: {position: 'relative', margin: 0, overflow: 'hidden', borderRadius: {default: 18, [PHONE]: 14}, aspectRatio: {default: '1.5', [STACK]: '1.9', [PHONE]: '1.5'}, backgroundColor: '#3A2C22'},
  image: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  shotNote: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, paddingInline: {default: 20, [PHONE]: 16}, paddingBlockStart: 56, paddingBlockEnd: 14, color: '#FFFFFF', fontSize: 16, lineHeight: '22px', textWrap: 'balance', backgroundImage: 'linear-gradient(to top, rgba(24, 14, 8, 0.9) 0%, rgba(24, 14, 8, 0.74) 44%, rgba(24, 14, 8, 0) 100%)'},

  // ---- the table ----
  table: {display: 'grid', gridTemplateColumns: {default: 'repeat(22, minmax(0, 1fr))', [STACK]: 'repeat(11, minmax(0, 1fr))'}, rowGap: {default: 24, [PHONE]: 14}, marginBlockStart: {default: 38, [PHONE]: 22}, marginInline: -2},
  seat: {position: 'relative', display: 'block', width: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit'},
  seatOpen: {cursor: 'pointer', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: -2},
  there: {transitionProperty: 'opacity', transitionDuration: '220ms'},
  away: {opacity: 0.16},
  seatArt: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  pull: {transitionProperty: 'transform', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1.4, 0.4, 1)', transform: {default: 'translateY(0)', ':is(button:hover *)': 'translateY(-9px)', ':is(button:focus-visible *)': 'translateY(-9px)'}},
  pulled: {transform: 'translateY(-9px)'},
  arrive: {animationName: {default: sitDown, [REDUCED]: 'none'}, animationDuration: '520ms', animationTimingFunction: 'cubic-bezier(0.2, 1.3, 0.4, 1)'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 116, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 41}, lineHeight: 1, fontWeight: 620, letterSpacing: '-0.055em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 16, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', maxWidth: 500, textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- roles ----
  roles: {paddingBlockStart: {default: 84, [PHONE]: 56}},
  filters: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 240px 180px', [SNUG]: 'minmax(0, 1fr) minmax(0, 1fr)'}, gap: 12, alignItems: 'center', marginBlockStart: 32, marginBlockEnd: 18},
  teams: {display: 'flex', flexWrap: 'wrap', gap: 4, marginInlineStart: -12, gridColumn: {default: 'auto', [SNUG]: '1 / -1'}},
  count: {opacity: 0.7, fontVariantNumeric: 'tabular-nums', marginInlineStart: 6},
  role: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  roleHead: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 130px 280px 24px', [STACK]: 'minmax(0, 1fr) 150px 24px', [PHONE]: 'minmax(0, 1fr) 24px'},
    gridTemplateAreas: {default: '"title place pay arrow"', [STACK]: '"title pay arrow"', [PHONE]: '"title arrow" "pay arrow"'},
    columnGap: 24,
    rowGap: 2,
    alignItems: 'center',
    width: '100%',
    minHeight: 76,
    paddingInline: 0,
    paddingBlock: {default: 0, [PHONE]: 14},
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  roleTitle: {gridArea: 'title', fontSize: {default: 27, [PHONE]: 23}, lineHeight: 1.2, fontWeight: 580, letterSpacing: '-0.035em', color: {default: 'inherit', ':is(button:hover > *)': 'var(--lt-stop)'}},
  rolePlace: {gridArea: 'place', display: {default: 'block', [STACK]: 'none'}, color: 'var(--color-text-secondary)'},
  rolePay: {gridArea: 'pay', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 112px', [STACK]: 'minmax(0, 1fr)'}, alignItems: 'center', columnGap: 14, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  band: {position: 'relative', display: {default: 'block', [STACK]: 'none'}, height: 6, borderRadius: 3, backgroundColor: 'var(--color-neutral)'},
  bandFill: {position: 'absolute', insetBlock: 0, borderRadius: 3, backgroundColor: 'var(--lt-chair)'},
  arrow: {gridArea: 'arrow', display: 'grid', justifyItems: 'center', transitionProperty: 'transform', transitionDuration: {default: '200ms', [REDUCED]: '0ms'}},
  arrowOn: {transform: 'rotate(180deg)'},
  roleBody: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 420px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 24, paddingBlockEnd: 36},
  about: {margin: 0, fontSize: 19, lineHeight: '30px', maxWidth: 580, textWrap: 'pretty'},
  firsts: {margin: 0, marginBlockStart: 6, paddingInlineStart: 20, listStyle: 'disc', lineHeight: '28px'},
  roleFoot: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBlockStart: 22},
  cta: {height: 46, paddingInline: 22, fontSize: 17},
  last: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- a year ----
  year: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 420px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 40, marginBlockStart: 40, alignItems: 'start'},
  dials: {display: 'grid', gap: 30},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12, marginBlockEnd: 6},
  yearBig: {fontSize: {default: 'clamp(88px, 9.4vw, 136px)', [PHONE]: 66}, lineHeight: 0.95, fontWeight: 600, letterSpacing: '-0.065em', fontVariantNumeric: 'tabular-nums'},
  stack: {display: 'flex', gap: 3, height: {default: 64, [PHONE]: 48}, marginBlock: 26},
  slab: {minWidth: 4, borderRadius: 4, transitionProperty: 'flex-grow', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}},
  line: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'baseline', paddingBlock: 9, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  key: {width: 14, height: 14, borderRadius: 3, transform: 'translateY(2px)'},

  // ---- the room ----
  room: {position: 'relative', display: 'flex', alignItems: 'end', overflow: 'hidden', minHeight: {default: 620, [PHONE]: 520}, marginBlockStart: {default: 116, [PHONE]: 76}, color: '#FFFFFF', backgroundColor: '#1B1612'},
  roomShade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(to top, rgba(18, 11, 7, 0.88) 0%, rgba(18, 11, 7, 0.74) 30%, rgba(18, 11, 7, 0.1) 58%, rgba(18, 11, 7, 0) 100%)', [STACK]: 'linear-gradient(to top, rgba(18, 11, 7, 0.9) 0%, rgba(18, 11, 7, 0.78) 50%, rgba(18, 11, 7, 0.1) 78%, rgba(18, 11, 7, 0) 100%)'}},
  roomIn: {position: 'relative', boxSizing: 'border-box', width: '100%', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 420px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 14, alignItems: 'end', paddingBlockEnd: {default: 52, [PHONE]: 32}},

  // ---- hiring ----
  hiring: {paddingBlock: {default: 96, [PHONE]: 60}, backgroundColor: 'var(--lt-room)'},
  steps: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 32, margin: 0, marginBlockStart: 44, padding: 0, listStyle: 'none'},
  day: {color: 'var(--lt-stop)', fontWeight: 650},
  stepTitle: {margin: 0, marginBlock: 6, color: 'inherit', fontSize: 25, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.035em'},
  stepText: {margin: 0, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},

  footer: {paddingBlock: 44, color: 'var(--color-text-secondary)', fontSize: 16},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 20},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},

  apply: {display: 'grid', gap: 18, paddingInline: 16, paddingBlockEnd: 12},
  applyFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16},
  yourSeat: {width: 132, marginInline: 'auto', padding: 10, paddingBlockEnd: 0, borderRadius: 14, backgroundColor: 'var(--lt-room)', overflow: 'hidden'},
});

// ============= PEOPLE AT THE TABLE =============

const SKIN = ['#F2C7A5', '#8A5434', '#DFA77E', '#5F3822', '#F6D6BD', '#B97B52'];
const HAIR = ['#241812', '#7A4322', '#C98B3A', '#3A2A4E', '#8D8A92', '#141218', '#B5482A'];
const SHIRT = ['#33206B', '#F2B233', '#1E7A6C', '#FFFFFF', '#F09BB6', '#4B6FD8', '#5E6B2E', '#1B1530'];

function Hair({kind, fill}: {kind: number; fill: string}) {
  switch (kind) {
    case 0:
      return <path d="M17 58c-2-18 5-27 15-27s17 9 15 27c1 6 0 10-1 13-3-2-4-9-4-14-6-1-13-4-16-9-2 5-3 8-5 10 0 5-1 11-4 13-1-3-1-8 0-13Z" fill={fill} />;
    case 1:
      return <path d="M18 52c-1-13 6-20 15-20 8 0 15 5 13 19-3-3-4-6-5-9-7 2-15 1-18-2-2 4-3 8-5 12Z" fill={fill} />;
    case 2:
      return (
        <g fill={fill}>
          <circle cx="32" cy="27" r="7.5" />
          <path d="M18 54c-2-14 5-22 14-22s16 8 14 22c-3-6-7-11-14-11s-11 5-14 11Z" />
        </g>
      );
    case 3:
      return (
        <g fill={fill}>
          {[[19, 46, 6], [21, 37, 7], [30, 32, 8], [40, 35, 7], [45, 44, 6], [46, 53, 5], [18, 55, 5]].map(([x, y, r]) => (
            <circle key={x + y} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case 4:
      return <path d="M19 58c2 14 7 17 13 17s11-3 13-17c-3 3-5 4-7 4-3-2-9-2-12 0-2 0-4-1-7-4Z" fill={fill} />;
    case 5:
      return <path d="M14 84c0-14 0-28 3-38 3-10 9-15 15-15s12 5 15 15 3 24 3 38c-5 4-8 4-11 4 3-10 5-20 3-30-2-8-5-12-10-12s-8 4-10 12c-2 10 0 20 3 30-3 0-6 0-11-4Z" fill={fill} />;
    default:
      return (
        <g>
          <path d="M18 49c0-12 6-18 14-18s14 6 14 18Z" fill={fill} />
          <path d="M16 49h34c3 0 4 3 1 4H16Z" fill={fill} />
        </g>
      );
  }
}

/** What each person has in front of them. */
function Setting({kind}: {kind: number}) {
  switch (kind) {
    case 0:
      return <path d="M14 106h24c0-7-5-11-12-11s-12 4-12 11Z" fill="#F2B233" stroke="#8F5E08" strokeWidth="1" />;
    case 1:
      return (
        <g>
          <path d="M42 106V92h11v14Z" fill="#FFFFFF" />
          <path d="M42 98h11v8H42Z" fill="#B0452B" />
        </g>
      );
    case 2:
      return <path d="M14 88h30l4 18H10Z" fill="#CFC9DE" stroke="#8D84A6" strokeWidth="1" />;
    case 3:
      return (
        <g>
          <path d="M46 106V88c0-3 2-4 2-7v-5h5v5c0 3 2 4 2 7v18Z" fill="#1E7A6C" />
          <path d="M12 106c0-5 4-8 9-8s9 3 9 8Z" fill="#FFFFFF" />
        </g>
      );
    case 4:
      return (
        <g>
          <path d="M16 98h28c-1 5-5 8-9 8H25c-4 0-8-3-9-8Z" fill="#FFFFFF" />
          <path d="M19 98c2-5 5-4 7-6 3 3 5 0 8 2 3 0 5 2 7 4Z" fill="#5E9A3C" />
        </g>
      );
    default:
      return <path d="M10 104h30c2 0 2 2 0 2H10c-2 0-2-2 0-2Z" fill="#FFFFFF" />;
  }
}

function Person({look, isYou = false}: {look: number; isYou?: boolean}) {
  const skin = SKIN[look % 6];
  const hair = HAIR[Math.floor(look / 3) % 7];
  const shirt = isYou ? 'var(--lt-chair)' : SHIRT[Math.floor(look / 5) % 8];
  const style = Math.floor(look / 11) % 7;
  const isLong = style === 5;
  const lean = ((look * 13) % 7) - 3;
  return (
    <g transform={\`rotate(\${lean} 32 110)\`}>
      {isLong && <Hair kind={5} fill={hair} />}
      <path d="M27 64h10v14H27Z" fill={skin} />
      <path d="M7 112c0-22 6-34 19-36 3 4 9 4 12 0 13 2 19 14 19 36Z" fill={shirt} />
      <ellipse cx="32" cy="54" rx="13" ry="15" fill={skin} />
      <circle cx="27" cy="54" r="1.5" fill="#1B1226" />
      <circle cx="37" cy="54" r="1.5" fill="#1B1226" />
      <path d={look % 3 === 0 ? 'M28 61q4 3.5 8 0' : 'M29 61.5h6'} fill="none" stroke="#1B1226" strokeWidth="1.4" strokeLinecap="round" />
      {!isLong && <Hair kind={style} fill={hair} />}
      {look % 5 === 2 && <path d="M21 54a5.5 5 0 1 0 11 0a5.5 5 0 1 0 -11 0ZM32 54a5.5 5 0 1 0 11 0a5.5 5 0 1 0 -11 0Z" fill="none" stroke="#1B1226" strokeWidth="1.4" />}
    </g>
  );
}

function Chair({isEmpty}: {isEmpty: boolean}) {
  const paint = isEmpty ? 'var(--lt-chair)' : '#8E6AA8';
  const deep = isEmpty ? 'var(--lt-chair-deep)' : '#6E4C88';
  return (
    <g>
      <path d="M10 112V46c0-9 7-14 22-14s22 5 22 14v66h-7V88H17v24Z" fill={paint} />
      <path d="M17 82V50c0-6 5-10 15-10s15 4 15 10v32Z" fill={deep} />
      <path d="M22 84V44h4v40ZM30 84V42h4v42ZM38 84V44h4v40Z" fill={paint} />
    </g>
  );
}

function SeatArt({seat, applicant, isPulled = false, isAway = false}: {seat: Seat; applicant?: string; isPulled?: boolean; isAway?: boolean}) {
  const isEmpty = seat.roleId !== undefined && !applicant;
  const isYou = Boolean(applicant);
  const card = applicant?.trim().split(/\\s+/)[0].slice(0, 8);
  return (
    <svg viewBox="0 18 64 112" aria-hidden {...stylex.props(s.seatArt)}>
      <g {...stylex.props(s.there, isAway && s.away)}>
      <g {...stylex.props(isEmpty && s.pull, isEmpty && isPulled && s.pulled)}>
        <Chair isEmpty={isEmpty || isYou} />
      </g>
      {!isEmpty && (
        <g {...stylex.props(isYou && s.arrive)}>
          <Person look={isYou ? 100 : seat.look} isYou={isYou} />
        </g>
      )}
      </g>
      <path d="M-1 106h66v9h-66Z" fill="#E0A766" />
      <path d="M-1 115h66v6h-66Z" fill="#A66E33" />
      {!isEmpty && !isYou && <Setting kind={(seat.look * 5 + 1) % 6} />}
      {isEmpty && (
        <g>
          <path d="M12 104h40c3 0 3 2 0 2H12c-3 0-3-2 0-2Z" fill="#FFFFFF" />
          <path d="M23 104 32 87l9 17Z" fill="#FFFFFF" />
          <path d="M32 87l9 17h-6Z" fill="#D9D2E8" />
        </g>
      )}
      {isYou && (
        <g>
          <path d="M9 95h46v14H9Z" fill="#FFFFFF" />
          <text x="32" y="105.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#221640">
            {card}
          </text>
        </g>
      )}
    </svg>
  );
}

interface TableProps {
  team: Team | 'all';
  /** Chairs that match the list below. */
  shownIds: string[];
  openId: string | null;
  applied: Record<string, string>;
  onPick: (roleId: string) => void;
}

function LongTable({team, shownIds, openId, applied, onPick}: TableProps) {
  return (
    <div {...stylex.props(s.table)}>
      {SEATS.map(seat => {
        const role = ROLES.find(item => item.id === seat.roleId);
        const isAway = team !== 'all' && seat.team !== team;
        if (!role) {
          return (
            <div key={seat.id} title={\`\${seat.name}, \${teamName(seat.team)}\`} {...stylex.props(s.seat)}>
              <SeatArt seat={seat} isAway={isAway} />
            </div>
          );
        }
        const applicant = applied[role.id];
        return (
          <button key={seat.id} type="button" title={applicant ? \`\${applicant}, \${role.title}\` : role.title} aria-label={applicant ? \`\${applicant}, waiting to hear about \${role.title}\` : \`Empty chair: \${role.title}, \${teamName(role.team)}\`} onClick={() => onPick(role.id)} {...stylex.props(s.seat, s.seatOpen)}>
            <SeatArt key={applicant ?? 'empty'} seat={seat} applicant={applicant} isPulled={openId === role.id} isAway={!shownIds.includes(role.id)} />
          </button>
        );
      })}
    </div>
  );
}

// ============= ROLES =============

function neighbours(roleId: string): string {
  const at = SEATS.findIndex(seat => seat.roleId === roleId);
  const before = SEATS.slice(0, at).reverse().find(seat => seat.name)?.name;
  const after = SEATS.slice(at + 1).find(seat => seat.name)?.name;
  return before && after ? \`Your chair is between \${before} and \${after}.\` : \`Your chair is next to \${before ?? after}.\`;
}

interface RoleRowProps {
  role: Role;
  isOpen: boolean;
  applicant?: string;
  onToggle: () => void;
  onApply: () => void;
  rowRef: (element: HTMLElement | null) => void;
}

function RoleRow({role, isOpen, applicant, onToggle, onApply, rowRef}: RoleRowProps) {
  const from = ((role.low - 50) / 160) * 100;
  const size = ((role.high - role.low) / 160) * 100;
  return (
    <article ref={rowRef} {...stylex.props(s.role)}>
      <button type="button" aria-expanded={isOpen} onClick={onToggle} {...stylex.props(s.roleHead)}>
        <span {...stylex.props(s.roleTitle)}>{role.title}</span>
        <span {...stylex.props(s.rolePlace)}>{role.place}</span>
        <span {...stylex.props(s.rolePay)}>
          <span aria-hidden {...stylex.props(s.band)}>
            <span style={{insetInlineStart: \`\${from}%\`, width: \`\${size}%\`}} {...stylex.props(s.bandFill)} />
          </span>
          \${role.low}k to \${role.high}k
        </span>
        <span {...stylex.props(s.arrow, isOpen && s.arrowOn)}>
          <Icon icon={ChevronDownIcon} size="md" color="inherit" />
        </span>
      </button>
      {isOpen && (
        <div {...stylex.props(s.roleBody)}>
          <div>
            <p {...stylex.props(s.about)}>{role.about}</p>
            <div {...stylex.props(s.roleFoot)}>
              {applicant ? (
                <span {...stylex.props(s.strong)}>You are at the table, {applicant}. We will write within two days.</span>
              ) : (
                <>
                  <Button variant="primary" label="Take this chair" onClick={onApply} xstyle={s.cta} />
                  <span {...stylex.props(s.quiet)}>{neighbours(role.id)}</span>
                </>
              )}
            </div>
          </div>
          <div>
            <span {...stylex.props(s.strong)}>Your first three months</span>
            <ul {...stylex.props(s.firsts)}>
              {role.first.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div {...stylex.props(s.quiet)}>
              {teamName(role.team)}, {role.place === 'Anywhere' ? 'work from anywhere' : role.place}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function Apply({role, onDone, onClose}: {role: Role; onDone: (name: string) => void; onClose: () => void}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [story, setStory] = useState('');
  const [errors, setErrors] = useState<{name?: string; email?: string}>({});
  const [isDone, setDone] = useState(false);
  const seat = SEATS.find(item => item.roleId === role.id) ?? SEATS[0];
  const submit = () => {
    const next = {
      name: name.trim() === '' ? 'Enter your name' : undefined,
      email: /^\\S+@\\S+\\.\\S+$/.test(email.trim()) ? undefined : email.trim() === '' ? 'Enter your email' : 'That address is missing something',
    };
    setErrors(next);
    if (next.name || next.email) return;
    setDone(true);
    onDone(name.trim());
  };
  return (
    <>
      <DialogHeader title={isDone ? 'Sit down, you are in' : role.title} subtitle={isDone ? undefined : \`$\${role.low}k to $\${role.high}k, \${role.place}\`} onOpenChange={onClose} />
      <div {...stylex.props(s.apply)}>
        {isDone ? (
          <>
            <div {...stylex.props(s.yourSeat)}>
              <SeatArt seat={seat} applicant={name.trim()} />
            </div>
            <p role="status" style={{marginBlockStart: 0}} {...stylex.props(s.sub)}>
              Your chair is saved while we read. You will hear from a person at {email.trim()} within two working days.
            </p>
            <div {...stylex.props(s.applyFoot)}>
              <span />
              <Button size="lg" variant="primary" label="See the table" onClick={onClose} />
            </div>
          </>
        ) : (
          <>
            <TextInput size="lg" label="Your name" value={name} onChange={value => setName(value)} status={errors.name ? {type: 'error', message: errors.name} : undefined} width="100%" />
            <TextInput size="lg" type="email" label="Your email" value={email} onChange={value => setEmail(value)} onEnter={submit} status={errors.email ? {type: 'error', message: errors.email} : undefined} width="100%" />
            <TextArea label="Tell us about something you fixed" isOptional value={story} onChange={value => setStory(value)} rows={3} width="100%" />
            <div {...stylex.props(s.applyFoot)}>
              <span {...stylex.props(s.quiet)}>No CV needed</span>
              <Button size="lg" variant="primary" label="Take this chair" onClick={submit} />
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ============= A YEAR =============

function Year({role}: {role: Role}) {
  const [share, setShare] = useState(50);
  const [year, setYear] = useState(1);
  const [cover, setCover] = useState('partner');
  const start = (role.low + ((role.high - role.low) * share) / 100) * 1000;
  // Pay rises 4% each year. Shares are half of starting pay, spread over four years.
  const pay = start * 1.04 ** (year - 1);
  const lines = [
    {id: 'pay', name: year === 1 ? 'Pay' : 'Pay, with 4% each year', value: pay, paint: 'light-dark(#33206B, #B8A3FF)'},
    {id: 'shares', name: year <= 4 ? 'Shares, a quarter each year' : 'Shares, a smaller grant after year four', value: year <= 4 ? start / 8 : start / 14, paint: 'light-dark(#EE4327, #FF6A4C)'},
    {id: 'health', name: 'Health cover, all of it', value: HEALTH.find(item => item.id === cover)?.value ?? 0, paint: 'light-dark(#1E7A6C, #58C7B4)'},
    {id: 'pension', name: 'Retirement, 6% on top', value: pay * 0.06, paint: 'light-dark(#F2B233, #FFC857)'},
    {id: 'dinner', name: 'Dinner at places that use us', value: 2_400, paint: 'light-dark(#F09BB6, #F4A9C1)'},
  ];
  const total = lines.reduce((sum, line) => sum + line.value, 0);
  const days = Math.min(30, 24 + year);
  return (
    <div {...stylex.props(s.year)}>
      <div {...stylex.props(s.dials)}>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>{share < 25 ? 'Learning the job' : share < 75 ? 'Doing it already' : 'Teaching others'}</span>
            <span {...stylex.props(s.strong, s.num)}>{usd(start)}</span>
          </div>
          <Slider label="Where you start in the pay range" isLabelHidden valueDisplay="none" min={0} max={100} step={5} value={share} onChange={setShare} formatValue={() => usd(start)} />
        </div>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Time at the table</span>
            <span {...stylex.props(s.strong, s.num)}>Year {year}</span>
          </div>
          <Slider label="Year at Longtable" isLabelHidden valueDisplay="none" min={1} max={6} value={year} onChange={setYear} formatValue={value => \`Year \${value}\`} />
        </div>
        <div>
          <div {...stylex.props(s.dialHead)}>Who we cover</div>
          <SegmentedControl label="Who we cover" size="lg" layout="fill" value={cover} onChange={setCover}>
            {HEALTH.map(item => (
              <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
            ))}
          </SegmentedControl>
        </div>
        <div>
          <span {...stylex.props(s.strong)}>{days} days off</span>, plus the week between Christmas and New Year.
          {year >= 4 ? ' Year four comes with six paid weeks away, for anything you like.' : ' In year four you also get six paid weeks away.'}
        </div>
      </div>
      <div>
        <div aria-live="polite" {...stylex.props(s.yearBig)}>
          {usd(total)}
        </div>
        <div aria-hidden {...stylex.props(s.stack)}>
          {lines.map(line => (
            <div key={line.id} style={{flexGrow: line.value, flexBasis: 0, backgroundColor: line.paint}} {...stylex.props(s.slab)} />
          ))}
        </div>
        {lines.map(line => (
          <div key={line.id} {...stylex.props(s.line)}>
            <span style={{backgroundColor: line.paint}} {...stylex.props(s.key)} />
            <span>{line.name}</span>
            <span {...stylex.props(s.strong, s.num)}>{usd(line.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============= PAGE =============

function TableMark() {
  return (
    <svg width="30" height="20" viewBox="0 0 30 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
      <path d="M2 10h26M6 10v9M24 10v9" />
      <path d="M9 5V1.5M15 5V1.5" />
      <path d="M21 5V1.5" stroke="var(--lt-chair)" />
    </svg>
  );
}

export default function CareersJobsLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [team, setTeam] = useState<Team | 'all'>('all');
  const [place, setPlace] = useState('any');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [applied, setApplied] = useState<Record<string, string>>({});
  const tableRef = useRef<HTMLElement>(null);
  const rolesRef = useRef<HTMLElement>(null);
  const yearRef = useRef<HTMLElement>(null);
  const hiringRef = useRef<HTMLElement>(null);
  const rows = useRef(new Map<string, HTMLElement>());

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return ROLES.filter(role => (team === 'all' || role.team === team) && (place === 'any' || role.place === place) && (words === '' || \`\${role.title} \${role.about} \${teamName(role.team)}\`.toLowerCase().includes(words)));
  }, [team, place, query]);
  const chairs = ROLES.length - Object.keys(applied).length;
  const yearRole = ROLES.find(role => role.id === openId) ?? ROLES[0];
  const applying = ROLES.find(role => role.id === applyingId);

  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const clear = () => {
    setTeam('all');
    setPlace('any');
    setQuery('');
  };
  const pick = (roleId: string) => {
    clear();
    setOpenId(roleId);
    window.requestAnimationFrame(() => rows.current.get(roleId)?.scrollIntoView({behavior: 'smooth', block: 'center'}));
  };
  const links = [
    {label: 'Pay', onClick: () => go(yearRef)},
    {label: 'How we hire', onClick: () => go(hiringRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <TableMark />
                Longtable
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label={\`\${chairs} open roles\`} onClick={() => go(rolesRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={tableRef} {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div {...stylex.props(s.heroWords)}>
                    <h1 {...stylex.props(s.h1)}>We kept you a chair</h1>
                    <p {...stylex.props(s.lede)}>
                      Longtable is 55 people who make ordering software for restaurants that belong to someone. The <span {...stylex.props(s.red)}>{chairs} red chairs</span> are open. Press one.
                    </p>
                  </div>
                  <figure {...stylex.props(s.shot)}>
                    <img src={photo('catalog/media-team-founders.webp')} alt="Four people laughing over sketches and coffee at a long wooden table" {...stylex.props(s.image)} />
                    <figcaption {...stylex.props(s.shotNote)}>The menus team, on whether half and half counts as one pizza</figcaption>
                  </figure>
                </div>
                <LongTable team={team} shownIds={shown.map(role => role.id)} openId={openId} applied={applied} onPick={pick} />
              </section>

              <section ref={rolesRef} {...stylex.props(s.wrap, s.roles)}>
                <h2 {...stylex.props(s.h2)}>Open chairs</h2>
                <div {...stylex.props(s.filters)}>
                  <div role="group" aria-label="Team" {...stylex.props(s.teams)}>
                    {[{id: 'all' as const, name: 'Everyone'}, ...TEAMS].map(item => {
                      const isOn = item.id === team;
                      const count = item.id === 'all' ? ROLES.length : ROLES.filter(role => role.team === item.id).length;
                      return (
                        <Button key={item.id} size="lg" variant={isOn ? 'primary' : 'ghost'} aria-pressed={isOn} label={\`\${item.name}, \${count}\`} onClick={() => setTeam(item.id)}>
                          {item.name}
                          <span {...stylex.props(s.count)}>{count}</span>
                        </Button>
                      );
                    })}
                  </div>
                  <TextInput label="Search roles" isLabelHidden size="lg" placeholder="Search roles" startIcon={SearchIcon} hasClear value={query} onChange={value => setQuery(value)} width="100%" />
                  <Selector
                    label="Place"
                    isLabelHidden
                    size="lg"
                    value={place}
                    onChange={value => setPlace(value)}
                    options={[
                      {value: 'any', label: 'Any place'},
                      {value: 'Chicago', label: 'Chicago'},
                      {value: 'Lisbon', label: 'Lisbon'},
                      {value: 'Anywhere', label: 'From anywhere'},
                    ]}
                    width="100%"
                  />
                </div>
                {shown.map(role => (
                  <RoleRow
                    key={role.id}
                    role={role}
                    isOpen={openId === role.id}
                    applicant={applied[role.id]}
                    onToggle={() => setOpenId(now => (now === role.id ? null : role.id))}
                    onApply={() => setApplyingId(role.id)}
                    rowRef={element => {
                      if (element) rows.current.set(role.id, element);
                      else rows.current.delete(role.id);
                    }}
                  />
                ))}
                <div {...stylex.props(s.last)}>{shown.length === 0 && <EmptyState title="No chair like that yet" description="Try another team or place, or write to us anyway at hello@longtable.example." actions={<Button size="lg" label="Show every chair" onClick={clear} />} />}</div>
              </section>

              <section ref={yearRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>What a year here is worth</h2>
                <p {...stylex.props(s.sub)}>Worked out for the {yearRole.title.toLowerCase().replace('spanish', 'Spanish')} role. Open another role above to see its numbers.</p>
                <Year role={yearRole} />
              </section>

              <section aria-label="The room" {...stylex.props(s.room)}>
                <img src={photo('catalog/scene-modern-office.webp')} alt="Long oak desks under tall factory windows, with olive trees in clay pots" {...stylex.props(s.image)} />
                <div {...stylex.props(s.roomShade)} />
                <div {...stylex.props(s.wrap, s.roomIn)}>
                  <h2 {...stylex.props(s.h2)}>The chair comes with a window</h2>
                  <p {...stylex.props(s.lede)}>This is the Lisbon room at nine in the morning. Nobody owns a desk, Ines waters the olive trees, and lunch is at one.</p>
                </div>
              </section>

              <section ref={hiringRef} {...stylex.props(s.hiring)}>
                <div {...stylex.props(s.wrap)}>
                  <h2 {...stylex.props(s.h2)}>Twelve days, and lunch</h2>
                  <ol {...stylex.props(s.steps)}>
                    {STEPS.map(step => (
                      <li key={step.day}>
                        <span {...stylex.props(s.day)}>{step.day}</span>
                        <h3 {...stylex.props(s.stepTitle)}>{step.title}</h3>
                        <p {...stylex.props(s.stepText)}>{step.text}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Longtable, above a bakery in Chicago and beside one in Lisbon.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Restaurants', 'Our handbook', 'Privacy for applicants'].map(link => (
                    <a key={link} href="#careers-jobs-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
      <Dialog
        isOpen={applying !== undefined}
        onOpenChange={() => setApplyingId(null)}
        width={460}
        purpose="form"
      >
        {applying && (
          <Apply
            role={applying}
            onDone={name => setApplied(now => ({...now, [applying.id]: name}))}
            onClose={() => {
              setApplyingId(null);
              if (applied[applying.id]) go(tableRef);
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};