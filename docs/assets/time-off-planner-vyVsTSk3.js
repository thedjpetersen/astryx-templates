var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Away: a team's time off, planned against one rule: at most three at once.
 *
 * Frame: header 60 | balances and team timeline (fill) | review panel 336.
 * The timeline shows five weeks, one row per person. Solid bars are approved,
 * hatched bars are waiting. The bottom row counts who is away each working day
 * and turns red past the limit, so a clash is visible before anyone reads it.
 *
 * Asking for days: press Request, or drag across your own row. The drawer
 * counts working days (no weekends, no company day), previews the balance that
 * would be left, and names the people it overlaps. The draft appears on the
 * timeline while the form is open.
 *
 * Responsive contract:
 *   >=1100px  review panel docked beside the timeline
 *   <1100px   review panel moves above the timeline
 *   <720px    names shrink to first names and stay pinned; the timeline pans
 *
 * Fixture policy: today is Thursday 9 July 2026. Days are integers counted
 * from 1 July 2026. No clocks, no randomness, no network.
 */

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DateInput, type DateInputProps} from '@astryxdesign/core/DateInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {ChevronLeftIcon, ChevronRightIcon, PlusIcon} from 'lucide-react';

// ============= DATES =============

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS: Record<number, string> = {5: 'June', 6: 'July', 7: 'August', 8: 'September', 9: 'October'};
const ORIGIN = Date.UTC(2026, 6, 1);
const TODAY = 8;
const COMPANY_DAY = 30;
const SPAN = 35;
const FIRST_WINDOW = 5;

type IsoDate = NonNullable<DateInputProps['value']>;

function civil(day: number) {
  const at = new Date(ORIGIN + day * 86_400_000);
  return {month: at.getUTCMonth(), date: at.getUTCDate(), weekday: at.getUTCDay()};
}
const toIso = (day: number) => new Date(ORIGIN + day * 86_400_000).toISOString().slice(0, 10) as IsoDate;
const fromIso = (iso: string) => {
  const [year, month, date] = iso.split('-').map(Number);
  return Math.round((Date.UTC(year, month - 1, date) - ORIGIN) / 86_400_000);
};
const shortDay = (day: number) => {
  const c = civil(day);
  return \`\${MONTHS[c.month]} \${c.date}\`;
};
const longDay = (day: number) => \`\${WEEKDAYS[civil(day).weekday].slice(0, 3)}, \${shortDay(day)}\`;
function rangeLabel(from: number, to: number): string {
  if (from === to) return longDay(from);
  return civil(from).month === civil(to).month
    ? \`\${shortDay(from)} to \${civil(to).date}\`
    : \`\${shortDay(from)} to \${shortDay(to)}\`;
}
const mondayOf = (day: number) => day - ((civil(day).weekday + 6) % 7);
function isWorkday(day: number): boolean {
  const {weekday} = civil(day);
  return weekday !== 0 && weekday !== 6 && day !== COMPANY_DAY;
}
function workdays(from: number, to: number): number[] {
  const days: number[] = [];
  for (let day = from; day <= to; day++) if (isWorkday(day)) days.push(day);
  return days;
}
const daysLabel = (count: number) => \`\${count} \${count === 1 ? 'day' : 'days'}\`;

// ============= PEOPLE AND REQUESTS =============

interface Member {
  id: string;
  name: string;
  isReport: boolean;
}
const TEAM: Member[] = [
  {id: 'you', name: 'Maya Chen', isReport: false},
  {id: 'priya', name: 'Priya Nair', isReport: true},
  {id: 'marcus', name: 'Marcus Bell', isReport: true},
  {id: 'ken', name: 'Ken Tanaka', isReport: true},
  {id: 'tessa', name: 'Tessa Okafor', isReport: true},
  {id: 'jonah', name: 'Jonah Reyes', isReport: false},
  {id: 'elin', name: 'Elin Sørensen', isReport: false},
  {id: 'ada', name: 'Ada Osei', isReport: false},
];
const LIMIT = 3;
const memberOf = (id: string) => TEAM.find(member => member.id === id) ?? TEAM[0];
const firstName = (id: string) => (id === 'you' ? 'you' : memberOf(id).name.split(' ')[0]);

type Kind = 'vacation' | 'personal' | 'sick' | 'parental';
type BankId = 'vacation' | 'personal' | 'sick';
const KINDS: Record<Kind, string> = {
  vacation: 'Vacation',
  personal: 'Personal',
  sick: 'Sick',
  parental: 'Parental leave',
};
type Status = 'pending' | 'approved' | 'declined';

interface Request {
  id: string;
  who: string;
  kind: Kind;
  from: number;
  to: number;
  status: Status;
  isHalf?: boolean;
  note?: string;
}

const INITIAL: Request[] = [
  {id: 'r1', who: 'jonah', kind: 'parental', from: 2, to: 36, status: 'approved', note: 'Back on August 7'},
  {id: 'r2', who: 'ken', kind: 'sick', from: 7, to: 8, status: 'approved'},
  {id: 'r3', who: 'marcus', kind: 'vacation', from: 12, to: 16, status: 'approved', note: 'Climbing in the Dolomites'},
  {id: 'r4', who: 'priya', kind: 'vacation', from: 15, to: 23, status: 'pending', note: 'My sister’s wedding in Jaipur'},
  {id: 'r5', who: 'elin', kind: 'vacation', from: 19, to: 29, status: 'approved', note: 'Family in Bergen'},
  {id: 'r6', who: 'you', kind: 'vacation', from: 22, to: 23, status: 'approved', note: 'Long weekend at the lake'},
  {id: 'r7', who: 'ken', kind: 'vacation', from: 21, to: 23, status: 'pending', note: 'Friends are in town'},
  {id: 'r8', who: 'tessa', kind: 'personal', from: 13, to: 13, status: 'pending', isHalf: true, note: 'Moving apartments, morning only'},
  {id: 'r9', who: 'tessa', kind: 'vacation', from: 26, to: 28, status: 'approved'},
  {id: 'r10', who: 'you', kind: 'personal', from: 34, to: 34, status: 'pending', note: 'Citizenship interview'},
  {id: 'r11', who: 'ada', kind: 'vacation', from: 35, to: 44, status: 'approved', note: 'Accra'},
  {id: 'r12', who: 'marcus', kind: 'personal', from: 33, to: 33, status: 'approved'},
];

const BANKS: Array<{id: BankId; name: string; total: number; used: number; note: string}> = [
  {id: 'vacation', name: 'Vacation', total: 20, used: 7, note: '5 can roll over to 2027'},
  {id: 'personal', name: 'Personal', total: 4, used: 1, note: 'Resets in January'},
  {id: 'sick', name: 'Sick', total: 10, used: 2.5, note: 'No approval needed'},
];

function costOf(request: Pick<Request, 'from' | 'to' | 'isHalf'>): number {
  const count = workdays(request.from, request.to).length;
  return request.isHalf && count === 1 ? 0.5 : count;
}

/** Everyone else with approved days in the range, and the days past the limit. */
function clashesFor(all: Request[], who: string, from: number, to: number) {
  const others = all.filter(r => r.who !== who && r.status === 'approved' && r.from <= to && r.to >= from);
  const crowded = workdays(from, to).filter(
    day => new Set(others.filter(r => r.from <= day && r.to >= day).map(r => r.who)).size + 1 > LIMIT,
  );
  const names = Array.from(
    new Set(others.filter(r => crowded.some(day => r.from <= day && r.to >= day)).map(r => r.who)),
  );
  return {crowded, names};
}

function joinWords(words: string[]): string {
  return words.length < 2 ? (words[0] ?? '') : \`\${words.slice(0, -1).join(', ')} and \${words[words.length - 1]}\`;
}
const crowdText = (days: number[]) =>
  days.length > 2 ? \`on \${days.length} of these days\` : \`on \${joinWords(days.map(shortDay))}\`;

// ============= STYLES =============

const PALETTE = {
  '--aw-brand': 'light-dark(#8D2F75, #EE9BD6)',
  '--aw-on-brand': 'light-dark(#FFFFFF, #33082A)',
  '--aw-vacation': 'light-dark(#8D2F75, #EE9BD6)',
  '--aw-vacation-fill': 'light-dark(#F3D9EC, #512643)',
  '--aw-vacation-ink': 'light-dark(#65194F, #FFD6F2)',
  '--aw-personal': 'light-dark(#B96A00, #F2B552)',
  '--aw-personal-fill': 'light-dark(#FBE6C5, #4C3815)',
  '--aw-personal-ink': 'light-dark(#6E3F00, #FFE1AC)',
  '--aw-sick': 'light-dark(#2F6FBA, #8AB8F2)',
  '--aw-sick-fill': 'light-dark(#DAE8F8, #223A56)',
  '--aw-sick-ink': 'light-dark(#174679, #CFE3FB)',
  '--aw-parental': 'light-dark(#3C8052, #83CC9A)',
  '--aw-parental-fill': 'light-dark(#DCEFE1, #234131)',
  '--aw-parental-ink': 'light-dark(#1F5532, #C9EED4)',
  '--aw-weekend': 'light-dark(#F2F5F8, #18181A)',
  '--aw-line': 'light-dark(rgba(5, 54, 89, 0.09), rgba(242, 244, 246, 0.08))',
  '--aw-over': 'light-dark(#C9283F, #FF7F8E)',
  '--aw-over-fill': 'light-dark(rgba(201, 40, 63, 0.09), rgba(255, 127, 142, 0.13))',
  '--aw-some': 'light-dark(#B9C5D0, #575D65)',
  '--aw-rest': 'light-dark(#E4E9EE, #34363B)',
  '--aw-used': 'light-dark(#8C99A6, #7D858E)',
} as CSSProperties;

function tint(kind: Kind): CSSProperties {
  return {
    '--tone': \`var(--aw-\${kind})\`,
    '--fill': \`var(--aw-\${kind}-fill)\`,
    '--ink': \`var(--aw-\${kind}-ink)\`,
  } as CSSProperties;
}

const DOCK = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const NAMES = 176;
const PHONE_NAMES = 92;
const PHONE_DAY = 30;
const HEAD = 54;
/** Height of one person in the "away each day" row. */
const UNIT = 8;
const COVER = 74;

const s = stylex.create({
  frame: {
    height: '100dvh',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    backgroundColor: 'var(--color-background-surface)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 17, lineHeight: '22px', letterSpacing: '-0.01em'},
  muted: {color: 'var(--color-text-secondary)', margin: 0},
  small: {fontSize: 12, lineHeight: '16px'},
  strong: {fontWeight: 600},
  numbers: {fontVariantNumeric: 'tabular-nums'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  grow: {flexGrow: 1, minWidth: 0},

  main: {
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
    padding: {default: 20, [PHONE]: 16},
    minWidth: 0,
  },
  banks: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: {default: 12, [PHONE]: 8},
  },
  bank: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: 'center',
    gap: {default: 16, [PHONE]: 8},
    padding: {default: 16, [PHONE]: 10},
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
    textAlign: {default: 'start', [PHONE]: 'center'},
  },
  gauge: {width: 84, height: 84, flexShrink: 0},
  arc: {
    transitionProperty: 'stroke-dasharray, stroke-dashoffset',
    transitionDuration: {default: '300ms', [CALM]: '0s'},
  },
  gaugeValue: {fontSize: 24, fontWeight: 600, fill: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', letterSpacing: '-0.02em'},
  gaugeWord: {fontSize: 11, fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'},
  bankWords: {display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0},
  bankName: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  bankLine: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 6, whiteSpace: 'nowrap'},
  bankNote: {display: {default: 'block', [PHONE]: 'none'}},
  dot: {width: 8, height: 8, flexShrink: 0, borderRadius: '50%'},

  section: {display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0},
  sectionHead: {display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flexWrap: 'wrap'},
  sectionTitle: {fontSize: 16, lineHeight: '22px'},

  pan: {
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    marginInline: {default: 0, [PHONE]: -16},
    overscrollBehaviorX: 'contain',
  },
  board: {
    position: 'relative',
    width: {default: '100%', [PHONE]: PHONE_NAMES + SPAN * PHONE_DAY},
    userSelect: 'none',
  },
  days: {display: 'flex', marginInlineStart: {default: NAMES, [PHONE]: PHONE_NAMES}, height: HEAD, position: 'relative', zIndex: 1},
  dayHead: {
    flexGrow: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    paddingBlockEnd: 4,
    fontSize: 11,
    lineHeight: '14px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    position: 'relative',
  },
  dayQuiet: {color: 'var(--color-text-disabled)'},
  dayDate: {display: 'grid', placeItems: 'center', minWidth: 20, height: 18},
  dayToday: {
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--aw-brand)',
    color: 'var(--aw-on-brand)',
    fontWeight: 600,
  },
  monthTag: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: 3,
    fontSize: 12,
    lineHeight: '14px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    whiteSpace: 'nowrap',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: {default: \`\${NAMES}px minmax(0, 1fr)\`, [PHONE]: \`\${PHONE_NAMES}px minmax(0, 1fr)\`},
    height: 48,
    position: 'relative',
    zIndex: 1,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  who: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    paddingInlineStart: {default: 0, [PHONE]: 16},
    paddingInlineEnd: 8,
    position: {default: 'static', [PHONE]: 'sticky'},
    insetInlineStart: 0,
    zIndex: 4,
    backgroundColor: 'var(--color-background-surface)',
  },
  whoFace: {display: {default: 'flex', [PHONE]: 'none'}},
  track: {position: 'relative', minWidth: 0},
  trackYours: {cursor: 'cell'},
  back: {
    position: 'absolute',
    insetBlockStart: HEAD,
    insetBlockEnd: 0,
    zIndex: 0,
    insetInlineStart: {default: NAMES, [PHONE]: PHONE_NAMES},
    insetInlineEnd: 0,
    display: 'flex',
    pointerEvents: 'none',
  },
  backDay: {
    flexGrow: 1,
    flexBasis: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'transparent',
  },
  backMonday: {borderInlineStartColor: 'var(--aw-line)'},
  backWeekend: {backgroundColor: 'var(--aw-weekend)'},
  backOver: {backgroundColor: 'var(--aw-over-fill)'},
  now: {
    position: 'absolute',
    insetBlockStart: 0,
    insetBlockEnd: COVER,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--aw-brand)',
    borderRadius: 1,
    opacity: 0.8,
  },
  bar: {
    appearance: 'none',
    position: 'absolute',
    insetBlockStart: 9,
    height: 29,
    display: 'flex',
    alignItems: 'center',
    boxSizing: 'border-box',
    minWidth: 0,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: 8,
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 1,
    zIndex: 1,
    filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(0.95)'}},
  },
  barPending: {
    borderStyle: 'dashed',
    borderColor: 'var(--tone)',
    backgroundColor: 'var(--color-background-surface)',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--fill) 0, var(--fill) 5px, transparent 5px, transparent 9px)',
  },
  barDraft: {
    borderWidth: 2,
    borderColor: 'var(--tone)',
    pointerEvents: 'none',
    zIndex: 2,
  },
  barOpen: {boxShadow: '0 0 0 2px var(--tone)'},
  barTiny: {paddingInline: 0, justifyContent: 'center'},
  cutStart: {borderStartStartRadius: 0, borderEndStartRadius: 0},
  cutEnd: {borderStartEndRadius: 0, borderEndEndRadius: 0},
  barLabel: {
    paddingInline: 3,
    borderRadius: 4,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  barLabelPending: {backgroundColor: 'var(--color-background-surface)'},

  coverRow: {height: COVER, borderBlockStartColor: 'var(--color-border-emphasized)'},
  cover: {display: 'flex', alignItems: 'flex-end', height: COVER - 1, minWidth: 0, position: 'relative'},
  coverDay: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    height: '100%',
    boxSizing: 'border-box',
    paddingBlockEnd: 6,
    fontSize: 11,
    lineHeight: '12px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  coverOver: {color: 'var(--aw-over)', fontWeight: 700},
  coverStack: {width: '56%', maxWidth: 16, display: 'flex', flexDirection: 'column', gap: 1},
  coverBar: {borderRadius: 3, backgroundColor: 'var(--aw-some)'},
  coverWait: {
    boxSizing: 'border-box',
    borderRadius: 3,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--aw-used)',
  },
  limit: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 6 + 12 + 3 + LIMIT * UNIT + 1,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--aw-over)',
    pointerEvents: 'none',
  },
  coverBarOver: {backgroundColor: 'var(--aw-over)'},
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 6,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    paddingInlineStart: {default: NAMES, [PHONE]: 0},
  },
  key: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 18, height: 12, borderRadius: 4, boxSizing: 'border-box', backgroundColor: 'var(--fill)'},
  swatchWait: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--tone)',
    backgroundColor: 'transparent',
  },

  panel: {display: 'flex', flexDirection: 'column', gap: 28, padding: {default: 16, [DOCK]: 0}},
  cards: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [DOCK]: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))'},
    gap: 12,
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
  },
  cardHead: {display: 'flex', alignItems: 'center', gap: 10},
  cardWhen: {fontSize: 16, lineHeight: '22px', fontWeight: 600, letterSpacing: '-0.005em', fontVariantNumeric: 'tabular-nums'},
  cardEnd: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBlockStart: 'auto'},
  warn: {
    margin: 0,
    paddingInlineStart: 10,
    borderInlineStartWidth: 3,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--aw-over)',
    fontSize: 13,
    lineHeight: '18px',
  },
  calm: {borderInlineStartColor: 'var(--aw-parental)', color: 'var(--color-text-secondary)'},
  lines: {display: 'flex', flexDirection: 'column'},
  line: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  peek: {display: 'flex', flexDirection: 'column', gap: 14},

  formHead: {padding: 16},
  form: {display: 'flex', flexDirection: 'column', gap: 22, paddingInline: 16, paddingBlockEnd: 24},
  kinds: {display: 'flex', flexDirection: 'column', gap: 6},
  kind: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingBlock: 0,
    paddingInline: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  kindOn: {borderColor: 'var(--tone)', backgroundColor: 'var(--fill)', color: 'var(--ink)', fontWeight: 600},
  dates: {display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', columnGap: 10, rowGap: 16},
  sum: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    padding: 14,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--fill)',
    color: 'var(--ink)',
  },
  sumTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  sumBig: {fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},
  meter: {display: 'flex', gap: 2, height: 8, borderRadius: 4, overflow: 'hidden'},
  meterPart: {height: '100%', flexBasis: 0},
  mini: {display: 'flex', gap: 3, alignItems: 'flex-end', height: 48},
  miniDay: {flexGrow: 1, flexBasis: 0, maxWidth: 34, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, fontSize: 11, lineHeight: '12px'},
  miniStack: {display: 'flex', flexDirection: 'column-reverse', gap: 2, width: '100%', alignItems: 'center'},
  miniUnit: {width: '100%', height: 5, borderRadius: 2, backgroundColor: 'var(--aw-some)'},
  miniYou: {backgroundColor: 'var(--tone)'},
  miniOver: {backgroundColor: 'var(--aw-over)'},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const pct = (days: number) => \`\${(days / SPAN) * 100}%\`;

// ============= PIECES =============

function AwayMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--aw-brand)" />
      <path d="M8 17a6 6 0 0 1 12 0z" fill="var(--aw-on-brand)" />
      <path
        d="M5.5 20.5h17M14 6.5v2M7.2 9.4l1.3 1.4M20.8 9.4l-1.3 1.4"
        stroke="var(--aw-on-brand)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface GaugeProps {
  kind: BankId;
  total: number;
  used: number;
  booked: number;
  waiting: number;
  label: string;
}

/** Three quarters of a ring: used, booked, waiting, then what is left. */
function Gauge({kind, total, used, booked, waiting, label}: GaugeProps) {
  const radius = 36;
  const full = 2 * Math.PI * radius;
  const sweep = full * 0.75;
  const gap = 2.5;
  let offset = 0;
  const parts = [
    {id: 'used', size: used, color: 'var(--aw-used)', opacity: 1},
    {id: 'booked', size: booked, color: \`var(--aw-\${kind})\`, opacity: 1},
    {id: 'waiting', size: waiting, color: \`var(--aw-\${kind})\`, opacity: 0.45},
  ];
  const left = Math.max(0, total - used - booked - waiting);
  return (
    <svg viewBox="0 0 84 84" role="img" aria-label={label} {...stylex.props(s.gauge)}>
      <g transform="rotate(135 42 42)" fill="none" strokeWidth="8">
        <circle cx="42" cy="42" r={radius} stroke="var(--aw-rest)" strokeDasharray={\`\${sweep} \${full}\`} />
        {parts.map(part => {
          const size = (Math.min(part.size, total) / total) * sweep;
          const from = offset;
          offset += size;
          return (
            <circle
              key={part.id}
              cx="42"
              cy="42"
              r={radius}
              stroke={part.color}
              strokeOpacity={part.opacity}
              strokeDasharray={\`\${Math.max(0, size - gap)} \${full}\`}
              strokeDashoffset={-from}
              {...stylex.props(s.arc)}
            />
          );
        })}
      </g>
      <text x="42" y="48" textAnchor="middle" {...stylex.props(s.gaugeValue)}>
        {left}
      </text>
      <text x="42" y="70" textAnchor="middle" {...stylex.props(s.gaugeWord)}>
        left
      </text>
    </svg>
  );
}

// ============= PAGE =============

interface Draft {
  kind: BankId;
  from: number;
  to: number;
  isHalf: boolean;
  note: string;
}

function PlannerPage() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isDocked = useMediaQuery('(min-width: 1100px)', true);

  const [requests, setRequests] = useState(INITIAL);
  const [first, setFirst] = useState(FIRST_WINDOW);
  const [draft, setDraft] = useState<Draft>({kind: 'vacation', from: 35, to: 37, isHalf: false, note: ''});
  const [isAsking, setIsAsking] = useState(false);
  const [sweep, setSweep] = useState<{from: number; to: number} | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);

  const anchor = useRef<HTMLElement | null>(null);
  const yourTrack = useRef<HTMLDivElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  const last = first + SPAN - 1;
  const days = Array.from({length: SPAN}, (_, i) => first + i);

  useLayoutEffect(() => {
    if (isPhone && pan.current) pan.current.scrollLeft = Math.max(0, (TODAY - first - 2) * PHONE_DAY);
  }, [isPhone, first]);

  const live = requests.filter(r => r.status !== 'declined');

  /** Approved and waiting people per working day. */
  const cover = useMemo(() => {
    const map = new Map<number, {away: number; waiting: number}>();
    for (let day = first; day <= last; day++) {
      if (!isWorkday(day)) continue;
      const on = requests.filter(r => r.from <= day && r.to >= day);
      map.set(day, {
        away: new Set(on.filter(r => r.status === 'approved').map(r => r.who)).size,
        waiting: new Set(on.filter(r => r.status === 'pending').map(r => r.who)).size,
      });
    }
    return map;
  }, [requests, first, last]);

  const sumFor = (kind: BankId, status: Status) =>
    requests
      .filter(r => r.who === 'you' && r.kind === kind && r.status === status)
      .reduce((sum, r) => sum + costOf(r), 0);

  const toReview = requests.filter(r => r.status === 'pending' && memberOf(r.who).isReport);
  const yours = requests.filter(r => r.who === 'you').sort((a, b) => a.from - b.from);
  const awayToday = live.filter(r => r.status === 'approved' && r.from <= TODAY && r.to >= TODAY);

  const answer = (request: Request, status: Status) => {
    setOpenId(null);
    setRequests(all => all.map(r => (r.id === request.id ? {...r, status} : r)));
    toast({
      body: \`\${status === 'approved' ? 'Approved' : 'Declined'} \${firstName(request.who)}, \${rangeLabel(request.from, request.to)}\`,
      endContent: (
        <Button
          label="Undo"
          variant="ghost"
          size="sm"
          onClick={() => setRequests(all => all.map(r => (r.id === request.id ? {...r, status: 'pending'} : r)))}
        />
      ),
    });
  };

  const ask = (from: number, to: number) => {
    setDraft(current => ({...current, from, to, isHalf: false}));
    setOpenId(null);
    setIsAsking(true);
  };

  const dayAt = (x: number) => {
    const box = yourTrack.current?.getBoundingClientRect();
    if (!box) return first;
    return Math.min(last, Math.max(first, first + Math.floor(((x - box.left) / box.width) * SPAN)));
  };

  const beginSweep = (e: ReactPointerEvent) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const from = Math.max(TODAY, dayAt(e.clientX));
    let to = from;
    setSweep({from, to});
    const move = (p: PointerEvent) => {
      to = Math.max(TODAY, dayAt(p.clientX));
      setSweep({from: Math.min(from, to), to: Math.max(from, to)});
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setSweep(null);
      window.setTimeout(() => ask(Math.min(from, to), Math.max(from, to)), 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  // ---- draft numbers ----
  const bank = BANKS.find(b => b.id === draft.kind) ?? BANKS[0];
  const cost = costOf(draft);
  const free = bank.total - bank.used - sumFor(draft.kind, 'approved') - sumFor(draft.kind, 'pending');
  const after = free - cost;
  const isBackwards = draft.to < draft.from;
  const doubled = live.find(r => r.who === 'you' && r.from <= draft.to && r.to >= draft.from);
  const draftClash = clashesFor(requests, 'you', draft.from, draft.to);
  const problem = isBackwards
    ? 'The last day is before the first.'
    : cost === 0
      ? 'These days are already off for everyone.'
      : doubled
        ? \`You already asked for \${rangeLabel(doubled.from, doubled.to)}.\`
        : after < 0
          ? \`That is \${daysLabel(-after)} more than you have.\`
          : null;

  const submit = () => {
    if (problem) return;
    const id = \`new-\${nextId.current++}\`;
    const isSick = draft.kind === 'sick';
    setRequests(all => [
      ...all,
      {
        id,
        who: 'you',
        kind: draft.kind,
        from: draft.from,
        to: draft.to,
        isHalf: draft.isHalf && cost <= 1,
        status: isSick ? 'approved' : 'pending',
        note: draft.note.trim() || undefined,
      },
    ]);
    setIsAsking(false);
    setDraft(current => ({...current, note: ''}));
    // Keep the new bar in view, with as much of the current weeks as possible.
    if (draft.to > last) setFirst(mondayOf(draft.to) + 7 - SPAN);
    else if (draft.from < first) setFirst(mondayOf(draft.from));
    toast({body: isSick ? 'Marked as sick. Feel better soon.' : \`Sent. Dana will answer \${rangeLabel(draft.from, draft.to)}.\`});
  };

  const opened = requests.find(r => r.id === openId);
  const cancelling = requests.find(r => r.id === cancelId);
  const ghost = sweep ?? (isAsking && !isBackwards ? draft : null);

  const isOverLimit = (request: Request) =>
    clashesFor(requests, request.who, request.from, request.to).crowded.length > 0;

  const clashNote = (request: Request) => {
    const {crowded, names} = clashesFor(requests, request.who, request.from, request.to);
    return crowded.length > 0 ? (
      <p {...stylex.props(s.warn)}>
        Over the limit {crowdText(crowded)}: {joinWords(names.map(firstName))} {names.length === 1 && names[0] !== 'you' ? 'is' : 'are'}{' '}
        away too.
      </p>
    ) : (
      <p {...stylex.props(s.warn, s.calm)}>Enough people stay.</p>
    );
  };

  const review = (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={2} xstyle={s.sectionTitle}>
          {toReview.length === 0 ? 'Nothing to answer' : \`\${toReview.length} to answer\`}
        </Heading>
      </div>
      {toReview.length === 0 ? (
        <p {...stylex.props(s.muted)}>New requests from your team show up here.</p>
      ) : (
        <div {...stylex.props(s.cards)}>
          {toReview.map(request => {
            const isOver = isOverLimit(request);
            const name = memberOf(request.who).name;
            return (
              <article key={request.id} {...stylex.props(s.card)}>
                <div {...stylex.props(s.cardHead)}>
                  <Avatar name={name} size={32} />
                  <div {...stylex.props(s.grow)}>
                    <div {...stylex.props(s.strong)}>{name}</div>
                    <div {...stylex.props(s.muted, s.small)}>
                      {KINDS[request.kind]}, {request.isHalf ? 'half a day' : daysLabel(costOf(request))}
                    </div>
                  </div>
                </div>
                <div>
                  <div {...stylex.props(s.cardWhen)}>{rangeLabel(request.from, request.to)}</div>
                  {request.note && <p {...stylex.props(s.muted)}>{request.note}</p>}
                </div>
                {clashNote(request)}
                <div {...stylex.props(s.cardEnd)}>
                  <Button
                    label={\`Decline \${name}\`}
                    variant="secondary"
                    onClick={() => answer(request, 'declined')}>
                    Decline
                  </Button>
                  <Button
                    label={\`Approve \${name}\`}
                    variant={isOver ? 'secondary' : 'primary'}
                    onClick={() => answer(request, 'approved')}>
                    {isOver ? 'Approve anyway' : 'Approve'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  const mine = (
    <section {...stylex.props(s.section)}>
      <Heading level={2} xstyle={s.sectionTitle}>
        Your days
      </Heading>
      {yours.length === 0 ? (
        <p {...stylex.props(s.muted)}>You have nothing booked. Take a break?</p>
      ) : (
        <div {...stylex.props(s.lines)}>
          {yours.map(request => (
            <div key={request.id} style={tint(request.kind)} {...stylex.props(s.line)}>
              <span
                style={{background: request.status === 'approved' ? 'var(--tone)' : 'transparent', boxShadow: 'inset 0 0 0 2px var(--tone)'}}
                {...stylex.props(s.dot)}
              />
              <div {...stylex.props(s.grow)}>
                <div {...stylex.props(s.strong, s.numbers)}>{rangeLabel(request.from, request.to)}</div>
                <div {...stylex.props(s.muted, s.small, s.clip)}>
                  {request.status === 'pending' ? 'Waiting for Dana' : (request.note ?? KINDS[request.kind])}
                </div>
              </div>
              <Button
                label={\`Cancel \${rangeLabel(request.from, request.to)}\`}
                variant="ghost"
                size="sm"
                onClick={() => setCancelId(request.id)}>
                Cancel
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const barFor = (request: Request) => {
    const from = Math.max(first, request.from);
    const to = Math.min(last, request.to);
    if (to < from) return null;
    const width = to - from + 1;
    const isTiny = width < 3;
    const isPending = request.status === 'pending';
    return (
      <button
        key={request.id}
        type="button"
        aria-label={\`\${memberOf(request.who).name}, \${KINDS[request.kind]}, \${rangeLabel(request.from, request.to)}, \${isPending ? 'waiting' : 'approved'}\`}
        style={{
          ...tint(request.kind),
          insetInlineStart: \`calc(\${pct(from - first)} + 2px)\`,
          width: \`calc(\${pct(request.isHalf ? 0.6 : width)} - 3px)\`,
        }}
        onPointerDown={e => e.stopPropagation()}
        onClick={e => {
          anchor.current = e.currentTarget;
          setOpenId(request.id);
        }}
        {...stylex.props(
          s.bar,
          isPending && s.barPending,
          isTiny && s.barTiny,
          request.from < first && s.cutStart,
          request.to > last && s.cutEnd,
          openId === request.id && s.barOpen,
        )}>
        {!isTiny && (
          <span {...stylex.props(s.barLabel, isPending && s.barLabelPending)}>{KINDS[request.kind]}</span>
        )}
      </button>
    );
  };

  const windowTitle = \`\${LONG_MONTHS[civil(first).month] ?? MONTHS[civil(first).month]}\${
    civil(first).month === civil(last).month ? '' : \` to \${LONG_MONTHS[civil(last).month] ?? MONTHS[civil(last).month]}\`
  }\`;

  const timeline = (
    <section aria-label="Team timeline" {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <div {...stylex.props(s.grow)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            {windowTitle}
          </Heading>
          <div {...stylex.props(s.muted, s.small)}>
            {isPhone ? \`At most \${LIMIT} away at once\` : \`At most \${LIMIT} of \${TEAM.length} away at once. Drag across your row to ask for days.\`}
          </div>
        </div>
        <IconButton
          label="One week back"
          variant="ghost"
          icon={<Icon icon={ChevronLeftIcon} size="sm" />}
          isDisabled={first <= -9}
          onClick={() => setFirst(first - 7)}
        />
        <Button label="Today" variant="secondary" size="sm" onClick={() => setFirst(FIRST_WINDOW)} />
        <IconButton
          label="One week forward"
          variant="ghost"
          icon={<Icon icon={ChevronRightIcon} size="sm" />}
          isDisabled={first >= 61}
          onClick={() => setFirst(first + 7)}
        />
      </div>

      <div ref={pan} {...stylex.props(s.pan)}>
        <div {...stylex.props(s.board)}>
          <div aria-hidden="true" {...stylex.props(s.back)}>
            {days.map(day => {
              const {weekday} = civil(day);
              return (
                <span
                  key={day}
                  {...stylex.props(
                    s.backDay,
                    weekday === 1 && s.backMonday,
                    !isWorkday(day) && s.backWeekend,
                    (cover.get(day)?.away ?? 0) > LIMIT && s.backOver,
                  )}
                />
              );
            })}
            {TODAY >= first && TODAY <= last && (
              <span style={{insetInlineStart: pct(TODAY - first + 0.5)}} {...stylex.props(s.now)} />
            )}
          </div>

          <div aria-hidden="true" {...stylex.props(s.days)}>
            {days.map(day => {
              const c = civil(day);
              return (
                <span key={day} {...stylex.props(s.dayHead, !isWorkday(day) && s.dayQuiet)}>
                  {c.date === 1 && <span {...stylex.props(s.monthTag)}>{MONTHS[c.month]}</span>}
                  {WEEKDAYS[c.weekday][0]}
                  <span {...stylex.props(s.dayDate, day === TODAY && s.dayToday)}>{c.date}</span>
                </span>
              );
            })}
          </div>

          {TEAM.map(member => (
            <div key={member.id} {...stylex.props(s.row)}>
              <div {...stylex.props(s.who)}>
                <span {...stylex.props(s.whoFace)}>
                  <Avatar name={member.name} size={24} />
                </span>
                <span {...stylex.props(s.clip, member.id === 'you' && s.strong)}>
                  {member.id === 'you' ? 'You' : isPhone ? firstName(member.id) : member.name}
                </span>
              </div>
              <div
                ref={member.id === 'you' ? yourTrack : undefined}
                onPointerDown={member.id === 'you' ? beginSweep : undefined}
                {...stylex.props(s.track, member.id === 'you' && s.trackYours)}>
                {live.filter(r => r.who === member.id).map(barFor)}
                {member.id === 'you' && ghost && ghost.to >= first && ghost.from <= last && (
                  <span
                    style={{
                      ...tint(draft.kind),
                      insetInlineStart: \`calc(\${pct(Math.max(first, ghost.from) - first)} + 2px)\`,
                      width: \`calc(\${pct(Math.min(last, ghost.to) - Math.max(first, ghost.from) + 1)} - 3px)\`,
                    }}
                    {...stylex.props(s.bar, s.barPending, s.barDraft)}
                  />
                )}
              </div>
            </div>
          ))}

          <div {...stylex.props(s.row, s.coverRow)}>
            <div {...stylex.props(s.who)}>
              <span {...stylex.props(s.small)}>
                {isPhone ? 'Away' : 'Away each day'}
                <br />
                <span {...stylex.props(s.muted)}>Limit {LIMIT}</span>
              </span>
            </div>
            <div {...stylex.props(s.cover)}>
              {days.map(day => {
                const count = cover.get(day);
                const away = count?.away ?? 0;
                const waiting = count?.waiting ?? 0;
                const isOver = away > LIMIT;
                return (
                  <span
                    key={day}
                    title={count ? \`\${longDay(day)}: \${away} away, \${count.waiting} waiting\` : longDay(day)}
                    {...stylex.props(s.coverDay, isOver && s.coverOver)}>
                    {away + waiting > 0 && (
                      <>
                        <span {...stylex.props(s.coverStack)}>
                          {waiting > 0 && <span style={{height: waiting * UNIT - 1}} {...stylex.props(s.coverWait)} />}
                          {away > 0 && (
                            <span style={{height: away * UNIT}} {...stylex.props(s.coverBar, isOver && s.coverBarOver)} />
                          )}
                        </span>
                        {away}
                      </>
                    )}
                  </span>
                );
              })}
              <span aria-hidden="true" {...stylex.props(s.limit)} />
            </div>
          </div>
        </div>
      </div>

      <div {...stylex.props(s.legend)}>
        {(['vacation', 'personal', 'sick', 'parental'] as Kind[]).map(kind => (
          <span key={kind} style={tint(kind)} {...stylex.props(s.key)}>
            <span {...stylex.props(s.swatch)} />
            {KINDS[kind]}
          </span>
        ))}
        <span style={tint('vacation')} {...stylex.props(s.key)}>
          <span {...stylex.props(s.swatch, s.swatchWait)} />
          Waiting
        </span>
        <span {...stylex.props(s.key)}>
          <span style={{background: 'var(--aw-weekend)', boxShadow: 'inset 0 0 0 1px var(--color-border)'}} {...stylex.props(s.swatch)} />
          Weekend, and company day on July 31
        </span>
      </div>
    </section>
  );

  const draftDays = isBackwards ? [] : workdays(draft.from, draft.to);

  return (
    <div style={PALETTE} {...stylex.props(s.frame)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <AwayMark />
              <div {...stylex.props(s.titles)}>
                <Heading level={1} xstyle={s.title}>
                  Time off
                </Heading>
                <div {...stylex.props(s.muted, s.small, s.clip)}>
                  {awayToday.length === 0
                    ? 'Everyone is in today'
                    : \`\${joinWords(awayToday.map(r => (r.who === 'you' ? 'You' : firstName(r.who))))} \${awayToday.length === 1 && awayToday[0].who !== 'you' ? 'is' : 'are'} away today\`}
                </div>
              </div>
              <Button
                label={isPhone ? 'Request' : 'Request time off'}
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => ask(35, 37)}
              />
            </div>
          </LayoutHeader>
        }
        end={
          isDocked ? (
            <LayoutPanel width={336} padding={0} hasDivider isScrollable label="Requests">
              <div {...stylex.props(s.panel)}>
                {review}
                {mine}
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable label="Balances and timeline">
            <div {...stylex.props(s.main)}>
              <section aria-label="Your balances" {...stylex.props(s.banks)}>
                {BANKS.map(item => {
                  const booked = sumFor(item.id, 'approved');
                  const waiting = sumFor(item.id, 'pending');
                  const left = item.total - item.used - booked - waiting;
                  return (
                    <div key={item.id} {...stylex.props(s.bank)}>
                      <Gauge
                        kind={item.id}
                        total={item.total}
                        used={item.used}
                        booked={booked}
                        waiting={waiting}
                        label={\`\${item.name}: \${left} of \${item.total} days left\`}
                      />
                      <div {...stylex.props(s.bankWords)}>
                        <span {...stylex.props(s.bankName)}>{item.name}</span>
                        <span {...stylex.props(s.bankLine, s.muted, s.small, s.numbers)}>
                          <span style={{background: 'var(--aw-used)'}} {...stylex.props(s.dot)} />
                          {item.used} of {item.total} used
                        </span>
                        {(booked > 0 || waiting > 0) && (
                          <span {...stylex.props(s.bankLine, s.muted, s.small, s.numbers)}>
                            <span style={{background: \`var(--aw-\${item.id})\`}} {...stylex.props(s.dot)} />
                            {[booked > 0 && \`\${booked} booked\`, waiting > 0 && \`\${waiting} waiting\`]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        )}
                        <span {...stylex.props(s.bankNote, s.muted, s.small)}>{item.note}</span>
                      </div>
                    </div>
                  );
                })}
              </section>
              {!isDocked && review}
              {timeline}
              {!isDocked && mine}
            </div>
          </LayoutContent>
        }
      />

      {opened && (
        <Popover
          key={opened.id}
          anchorRef={anchor as RefObject<HTMLElement>}
          isOpen
          onOpenChange={isOpen => !isOpen && setOpenId(null)}
          width={300}
          padding={4}
          label="Time off"
          content={
            <div style={{...PALETTE, ...tint(opened.kind)}} {...stylex.props(s.peek)}>
              <div {...stylex.props(s.cardHead)}>
                <Avatar name={memberOf(opened.who).name} size={32} />
                <div {...stylex.props(s.grow)}>
                  <div {...stylex.props(s.strong)}>{memberOf(opened.who).name}</div>
                  <div {...stylex.props(s.muted, s.small)}>
                    {KINDS[opened.kind]}, {opened.isHalf ? 'half a day' : daysLabel(costOf(opened))},{' '}
                    {opened.status === 'pending' ? 'waiting' : 'approved'}
                  </div>
                </div>
              </div>
              <div>
                <div {...stylex.props(s.cardWhen)}>{rangeLabel(opened.from, opened.to)}</div>
                {opened.note && <p {...stylex.props(s.muted)}>{opened.note}</p>}
              </div>
              {opened.status === 'pending' && clashNote(opened)}
              {opened.status === 'pending' && memberOf(opened.who).isReport && (
                <div {...stylex.props(s.cardEnd)}>
                  <Button label="Decline" variant="secondary" onClick={() => answer(opened, 'declined')} />
                  <Button
                    label={isOverLimit(opened) ? 'Approve anyway' : 'Approve'}
                    variant={isOverLimit(opened) ? 'secondary' : 'primary'}
                    onClick={() => answer(opened, 'approved')}
                  />
                </div>
              )}
              {opened.who === 'you' && (
                <Button
                  label="Cancel these days"
                  variant="secondary"
                  onClick={() => {
                    setOpenId(null);
                    setCancelId(opened.id);
                  }}
                />
              )}
            </div>
          }
        />
      )}

      <Drawer
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        side="end"
        width={416}
        padding={0}
        hasScrim={!isDocked}
        experimental={{isFullWidthOnMobile: true}}
        label="Request time off">
        <div style={{...PALETTE, ...tint(draft.kind)}}>
          <div {...stylex.props(s.formHead)}>
            <DrawerHeader title="Request time off" subtitle="Dana Whitfield approves" onOpenChange={setIsAsking} />
          </div>
          <form
            noValidate
            onSubmit={e => {
              e.preventDefault();
              submit();
            }}
            {...stylex.props(s.form)}>
            <div role="group" aria-label="Kind of time off" {...stylex.props(s.kinds)}>
              {BANKS.map(item => {
                const left = item.total - item.used - sumFor(item.id, 'approved') - sumFor(item.id, 'pending');
                const isOn = item.id === draft.kind;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isOn}
                    style={tint(item.id)}
                    onClick={() => setDraft({...draft, kind: item.id})}
                    {...stylex.props(s.kind, isOn && s.kindOn)}>
                    <span style={{background: 'var(--tone)'}} {...stylex.props(s.dot)} />
                    <span {...stylex.props(s.grow)}>{item.name}</span>
                    <span {...stylex.props(s.numbers)}>{left} left</span>
                  </button>
                );
              })}
            </div>

            <div {...stylex.props(s.dates)}>
              <DateInput
                label="First day"
                value={toIso(draft.from)}
                min={toIso(TODAY)}
                width="100%"
                onChange={value => {
                  if (!value) return;
                  const from = fromIso(value);
                  setDraft({...draft, from, to: Math.max(from, draft.to)});
                }}
              />
              <DateInput
                label="Last day"
                value={toIso(draft.to)}
                min={toIso(draft.from)}
                width="100%"
                onChange={value => value && setDraft({...draft, to: fromIso(value)})}
              />
            </div>
            {draft.from === draft.to && (
              <Switch
                label="Only half the day"
                value={draft.isHalf}
                onChange={isHalf => setDraft({...draft, isHalf})}
              />
            )}

            <div aria-live="polite" {...stylex.props(s.sum)}>
              <div {...stylex.props(s.sumTop)}>
                <span {...stylex.props(s.sumBig)}>{cost === 0.5 ? 'Half a day' : daysLabel(cost)}</span>
                <span {...stylex.props(s.numbers)}>
                  {after < 0 ? 'Not enough left' : \`\${after} left after\`}
                </span>
              </div>
              <div aria-hidden="true" {...stylex.props(s.meter)}>
                <span style={{flexGrow: bank.total - free, background: 'var(--aw-used)'}} {...stylex.props(s.meterPart)} />
                <span style={{flexGrow: Math.min(cost, free), background: 'var(--tone)'}} {...stylex.props(s.meterPart)} />
                <span
                  style={{flexGrow: Math.max(0, after), background: 'var(--color-background-surface)'}}
                  {...stylex.props(s.meterPart)}
                />
              </div>
              {problem && <span {...stylex.props(s.strong)}>{problem}</span>}
            </div>

            {draftDays.length > 0 && !problem && (
              <div {...stylex.props(s.section)}>
                {draftClash.crowded.length > 0 ? (
                  <p {...stylex.props(s.warn)}>
                    Over the limit {crowdText(draftClash.crowded)}. {joinWords(draftClash.names.map(firstName))}{' '}
                    {draftClash.names.length === 1 ? 'is' : 'are'} away too, so Dana may ask you to move.
                  </p>
                ) : (
                  <p {...stylex.props(s.warn, s.calm)}>Enough people stay on every day.</p>
                )}
                <div role="img" aria-label="People away on each day" {...stylex.props(s.mini)}>
                  {draftDays.slice(0, 10).map(day => {
                    const others = new Set(
                      requests
                        .filter(r => r.who !== 'you' && r.status === 'approved' && r.from <= day && r.to >= day)
                        .map(r => r.who),
                    ).size;
                    return (
                      <span key={day} {...stylex.props(s.miniDay)}>
                        <span {...stylex.props(s.miniStack)}>
                          {Array.from({length: others}, (_, i) => (
                            <span key={i} {...stylex.props(s.miniUnit)} />
                          ))}
                          <span {...stylex.props(s.miniUnit, s.miniYou, others + 1 > LIMIT && s.miniOver)} />
                        </span>
                        <span {...stylex.props(s.muted)}>{civil(day).date}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <TextInput
              label="Note"
              isOptional
              placeholder="Anything Dana should know"
              value={draft.note}
              onChange={note => setDraft({...draft, note})}
            />
            <div {...stylex.props(s.formEnd)}>
              <Button label="Close" variant="ghost" size="lg" onClick={() => setIsAsking(false)} />
              <Button
                label={draft.kind === 'sick' ? 'Mark as sick' : 'Send request'}
                type="submit"
                variant="primary"
                size="lg"
                isDisabled={problem != null}
              />
            </div>
          </form>
        </div>
      </Drawer>

      <AlertDialog
        isOpen={cancelling != null}
        onOpenChange={isOpen => !isOpen && setCancelId(null)}
        title="Cancel these days?"
        description={
          cancelling
            ? \`\${rangeLabel(cancelling.from, cancelling.to)} goes back to your \${KINDS[cancelling.kind].toLowerCase()} balance.\`
            : ''
        }
        cancelLabel="Keep them"
        actionLabel="Cancel days"
        onAction={() => {
          setRequests(all => all.filter(r => r.id !== cancelId));
          setCancelId(null);
          toast({body: 'Cancelled. The days are back in your balance.'});
        }}
      />
    </div>
  );
}

export default function TimeOffPlanner() {
  return (
    <ToastViewport position="bottomEnd">
      <PlannerPage />
    </ToastViewport>
  );
}
`;export{e as default};