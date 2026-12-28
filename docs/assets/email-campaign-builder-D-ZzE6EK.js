var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Email Campaign Studio: who gets it, what it says, when it goes, with the real
 * email in the middle the whole time.
 *
 * Frame: LayoutHeader (mark, campaign, schedule) | LayoutPanel start 384: the
 * audience, message, and timing editors | LayoutContent: the email in its inbox
 * | LayoutPanel end 316: whether it will arrive, and what to expect.
 *
 * The audience is a real filter over 12,400 generated contacts. The delivery
 * score reads the words in the message, and every problem has a button that
 * fixes it or takes you to it. Expected opens come from the audience, the hour,
 * and the score, so each edit moves the forecast.
 *
 * Responsive contract:
 * - >=1200px: editor, email, and checks side by side.
 * - 760-1199px: editor beside one pane that switches between email and checks.
 * - <760px: one pane at a time, switched at the top.
 *
 * Color: the email keeps its own colors because it is the artifact being sent.
 *
 * Fixture policy: a campaign drafted Monday, July 13, 2026. Contacts are seeded.
 * No clocks, randomness, or network images.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  SmartphoneIcon,
  SunIcon,
  XIcon,
} from 'lucide-react';

// ============= AUDIENCE =============

type FieldId = 'opened' | 'bought' | 'country' | 'roast';
interface Contact {
  opened: number;
  bought: number;
  country: string;
  roast: string;
  isOut: boolean;
}

const CONTACTS: Contact[] = (() => {
  let state = 20260713;
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  return Array.from({length: 12400}, () => {
    const keen = next();
    const place = next();
    const taste = next();
    return {
      opened: Math.floor((1 - keen) ** 1.4 * 180),
      bought: Math.max(0, Math.floor(keen * 7 - next() * 3)),
      country: place < 0.61 ? 'us' : place < 0.78 ? 'ca' : place < 0.93 ? 'uk' : 'au',
      roast: taste < 0.44 ? 'light' : taste < 0.79 ? 'medium' : 'dark',
      isOut: next() < 0.031,
    };
  });
})();

const FIELDS: Record<
  FieldId,
  {
    name: string;
    options: Array<{value: string; label: string}>;
    test: (contact: Contact, value: string) => boolean;
  }
> = {
  opened: {
    name: 'Opened mail',
    options: [
      {value: '30', label: 'in 30 days'},
      {value: '60', label: 'in 60 days'},
      {value: '90', label: 'in 90 days'},
    ],
    test: (contact, value) => contact.opened <= Number(value),
  },
  bought: {
    name: 'Bought coffee',
    options: [
      {value: '1', label: 'at least once'},
      {value: '3', label: '3 or more bags'},
      {value: '0', label: 'never'},
    ],
    test: (contact, value) =>
      value === '0' ? contact.bought === 0 : contact.bought >= Number(value),
  },
  country: {
    name: 'Lives in',
    options: [
      {value: 'us', label: 'United States'},
      {value: 'ca', label: 'Canada'},
      {value: 'uk', label: 'United Kingdom'},
      {value: 'au', label: 'Australia'},
    ],
    test: (contact, value) => contact.country === value,
  },
  roast: {
    name: 'Usually buys',
    options: [
      {value: 'light', label: 'light roasts'},
      {value: 'medium', label: 'medium roasts'},
      {value: 'dark', label: 'dark roasts'},
    ],
    test: (contact, value) => contact.roast === value,
  },
};
const FIELD_IDS = Object.keys(FIELDS) as FieldId[];

interface Rule {
  id: number;
  field: FieldId;
  value: string;
}

// ============= TIMING =============

type DayId = 'tue' | 'wed' | 'thu' | 'sat';
const DAYS: Record<DayId, {name: string; date: string; lift: number}> = {
  tue: {name: 'Tuesday', date: 'July 14', lift: 1},
  wed: {name: 'Wednesday', date: 'July 15', lift: 0.95},
  thu: {name: 'Thursday', date: 'July 16', lift: 0.97},
  sat: {name: 'Saturday', date: 'July 18', lift: 0.78},
};
const DAY_IDS = Object.keys(DAYS) as DayId[];
const FIRST_HOUR = 6;
/** Share of people who open, by the hour it was sent. */
const HOURS = [0.21, 0.28, 0.34, 0.39, 0.42, 0.38, 0.33, 0.3, 0.29, 0.27, 0.28, 0.31, 0.35, 0.33, 0.27, 0.2];
const hourName = (hour: number) =>
  \`\${hour % 12 === 0 ? 12 : hour % 12} \${hour < 12 ? 'AM' : 'PM'}\`;
const rateAt = (day: DayId, hour: number) => HOURS[hour - FIRST_HOUR] * DAYS[day].lift;

// ============= MESSAGE =============

const NAME = '{first name}';
interface Message {
  subject: string;
  second: string;
  preview: string;
  headline: string;
  body: string;
  button: string;
  alt: string;
}
const START: Message = {
  subject: \`\${NAME}, the summer roast is here\`,
  second: 'It tastes like peaches',
  preview: 'A washed Ethiopian with peach and jasmine, roasted Thursday.',
  headline: 'Summer, in a bag',
  body: 'This one took us four months to find. It is a washed Ethiopian from the Gedeb hills, light enough to drink iced and sweet enough to skip the sugar.\\n\\nWe roasted 600 bags, so act now if you want one before the weekend.',
  button: 'Get a bag',
  alt: '',
};

const READERS = [
  {id: 'Dana', email: 'dana@fielder.co'},
  {id: 'Marcus', email: 'marcus.w@postbox.net'},
  {id: 'Yuki', email: 'yuki@tanaka.studio'},
];

/** Phrases that spam filters weigh, with something plainer to say. */
const RISKY: Array<{phrase: string; instead: string}> = [
  {phrase: 'act now', instead: 'order soon'},
  {phrase: 'risk free', instead: 'easy to return'},
  {phrase: '100% free', instead: 'on us'},
  {phrase: 'winner', instead: 'favorite'},
  {phrase: '!!!', instead: '.'},
];

type FixTarget = 'alt' | 'subject' | 'preview' | 'body';
interface Check {
  id: string;
  ok: boolean;
  cost: number;
  title: string;
  detail: string;
  fix?: {label: string; target: FixTarget; patch?: Partial<Message>};
}

function runChecks(message: Message): Check[] {
  const words = \`\${message.subject} \${message.headline} \${message.body}\`.toLowerCase();
  const risky = RISKY.find(item => words.includes(item.phrase));
  const swap = (text: string) =>
    risky
      ? text.replace(new RegExp(risky.phrase.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'), 'gi'), risky.instead)
      : text;
  const letters = message.subject.replace(NAME, '').replace(/[^a-z]/gi, '');
  const isLoud = letters.length > 6 && letters === letters.toUpperCase();
  return [
    {
      id: 'words',
      ok: !risky,
      cost: 12,
      title: risky ? \`“\${risky.phrase}” looks like spam\` : 'No spammy phrases',
      detail: risky ? \`Say “\${risky.instead}” instead.\` : '',
      fix: {
        label: 'Reword it',
        target: 'body',
        patch: {
          subject: swap(message.subject),
          headline: swap(message.headline),
          body: swap(message.body),
        },
      },
    },
    {
      id: 'alt',
      ok: message.alt.trim() !== '',
      cost: 9,
      title: message.alt.trim() ? 'Picture is described' : 'The picture has no description',
      detail: message.alt.trim() ? '' : 'One in three people reads with pictures off.',
      fix: {label: 'Describe it', target: 'alt'},
    },
    {
      id: 'subject',
      ok: message.subject.trim() !== '' && message.subject.length <= 50 && !isLoud,
      cost: 10,
      title: isLoud
        ? 'The subject is all capitals'
        : message.subject.trim() === ''
          ? 'There is no subject'
          : message.subject.length > 50
            ? 'The subject is too long for a phone'
            : 'Subject fits on a phone',
      detail: message.subject.length > 50 ? 'Keep it under 50 letters.' : '',
      fix: {label: 'Edit subject', target: 'subject'},
    },
    {
      id: 'preview',
      ok: message.preview.trim() !== '',
      cost: 5,
      title: message.preview.trim() ? 'Preview line is written' : 'There is no preview line',
      detail: message.preview.trim() ? '' : 'Inboxes will show the first words of the email.',
      fix: {label: 'Write one', target: 'preview'},
    },
    {id: 'domain', ok: true, cost: 0, title: 'halyard.coffee is verified', detail: ''},
    {id: 'leave', ok: true, cost: 0, title: 'Easy to unsubscribe', detail: ''},
  ];
}

const count = (value: number) => Math.round(value).toLocaleString('en-US');

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': '#FFC02E',
  '--color-text-accent': 'light-dark(#825400, #FFCB57)',
  '--color-icon-accent': 'light-dark(#825400, #FFCB57)',
  '--color-on-accent': '#291B00',
  '--color-accent-muted': 'light-dark(#FFF0CC, #3D3013)',
  '--color-background-body': 'light-dark(#F1F1EE, #111210)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1B19)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1B19)',
  '--color-text-secondary': 'light-dark(#60615B, #A9AAA3)',
  '--color-border': 'light-dark(#E3E3DE, #31322E)',
  '--color-border-emphasized': 'light-dark(#C8C8C1, #4C4D48)',
  '--color-neutral': 'light-dark(#E4E4DE, #292A27)',
  '--pm-dot': 'light-dark(#DFDFD9, #353631)',
  '--pm-ok': 'light-dark(#1E7B4C, #6FD3A0)',
  '--pm-bad': 'light-dark(#B23B16, #FF9E7A)',
  '--pm-bad-soft': 'light-dark(#FDEBE4, #3B211A)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },

  // ---- editor ----
  switchBar: {
    paddingInline: 16,
    paddingBlock: 10,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  tabs: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    paddingInline: 10,
    paddingBlockStart: 6,
    backgroundColor: 'var(--color-background-surface)',
  },
  editor: {display: 'flex', flexDirection: 'column', gap: 20, padding: 20},
  big: {
    margin: 0,
    marginBlockEnd: 4,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 34,
    lineHeight: '40px',
    fontWeight: 680,
    letterSpacing: '-0.022em',
  },
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  dots: {display: 'block', width: '100%', height: 'auto', marginBlockStart: 14},
  rules: {listStyle: 'none', margin: 0, padding: 0},
  rule: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 32px',
    alignItems: 'center',
    gap: 6,
    paddingBlock: 6,
  },
  and: {paddingBlock: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  test: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'var(--color-neutral)',
  },
  insert: {marginBlockStart: -12},

  // ---- hours ----
  hours: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 168},
  hour: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    height: '100%',
    display: 'flex',
    alignItems: 'flex-end',
    padding: 0,
    borderWidth: 0,
    borderRadius: 5,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-text-primary)'},
  },
  hourBar: {
    display: 'block',
    width: '100%',
    borderRadius: 5,
    backgroundColor: 'var(--color-border-emphasized)',
    transitionProperty: 'height, background-color',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
  },
  hourOn: {backgroundColor: 'var(--color-accent)'},
  hourAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },

  // ---- stage ----
  stage: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingBlock: 16,
    paddingInline: {default: 24, [PHONE]: 12},
    backgroundColor: 'var(--color-background-body)',
  },
  stageBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
    maxWidth: 640,
  },
  stageTools: {display: 'flex', alignItems: 'center', gap: 8},

  // ---- the email itself ----
  mail: {
    width: '100%',
    maxWidth: 640,
    borderRadius: 20,
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(20, 20, 10, 0.08), 0 14px 36px rgba(20, 20, 10, 0.1)',
    transitionProperty: 'max-width',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  mailPhone: {maxWidth: 375},
  inbox: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 12,
    padding: 16,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--m-line)',
    backgroundColor: 'var(--m-page)',
    color: 'var(--m-ink)',
  },
  sender: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 'var(--radius-full)',
    backgroundColor: '#143B34',
  },
  mailFrom: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 650},
  mailSubject: {display: 'block', fontSize: 15, lineHeight: '21px', overflowWrap: 'anywhere'},
  mailPreview: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--m-soft)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  mailTime: {fontSize: 13, lineHeight: '21px', color: 'var(--m-soft)', whiteSpace: 'nowrap'},
  mailBody: {backgroundColor: 'var(--m-page)', color: 'var(--m-ink)'},
  hero: {display: 'block', width: '100%', height: 'auto'},
  copy: {paddingInline: 32, paddingBlockStart: 28, paddingBlockEnd: 32},
  copyPhone: {paddingInline: 20},
  mailTitle: {
    margin: 0,
    color: 'var(--m-ink)',
    fontFamily: 'Georgia, "Iowan Old Style", serif',
    fontSize: 38,
    lineHeight: '44px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    overflowWrap: 'anywhere',
  },
  mailText: {
    margin: 0,
    color: 'var(--m-ink)',
    marginBlockStart: 14,
    maxWidth: 500,
    fontSize: 17,
    lineHeight: '27px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  mailButton: {
    display: 'inline-block',
    marginBlockStart: 22,
    paddingBlock: 13,
    paddingInline: 24,
    borderRadius: 10,
    backgroundColor: 'var(--m-button)',
    color: 'var(--m-on-button)',
    fontSize: 17,
    lineHeight: '22px',
    fontWeight: 650,
  },
  mailFoot: {
    paddingInline: 32,
    paddingBlock: 18,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--m-line)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--m-soft)',
  },
  editable: {
    cursor: 'pointer',
    borderRadius: 6,
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: '#FFC02E'},
    },
    outlineOffset: 4,
  },

  // ---- checks ----
  checks: {display: 'flex', flexDirection: 'column', gap: 30, padding: 20},
  score: {display: 'flex', alignItems: 'center', gap: 16},
  ring: {position: 'relative', width: 92, height: 92, flexShrink: 0},
  ringSvg: {display: 'block', width: '100%', height: '100%', transform: 'rotate(-90deg)'},
  ringTrack: {fill: 'none', stroke: 'var(--color-neutral)', strokeWidth: 9},
  ringFill: {
    fill: 'none',
    strokeWidth: 9,
    strokeLinecap: 'round',
    transitionProperty: 'stroke-dashoffset, stroke',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  ringText: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 30,
    fontWeight: 680,
    letterSpacing: '-0.02em',
  },
  scoreTitle: {margin: 0, fontSize: 19, lineHeight: '25px', fontWeight: 660, textWrap: 'balance'},
  checkList: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: 18},
  problem: {
    padding: 14,
    marginBlockEnd: 8,
    borderRadius: 14,
    backgroundColor: 'var(--pm-bad-soft)',
    fontSize: 15,
    lineHeight: '21px',
  },
  problemTitle: {display: 'block', fontWeight: 650, color: 'var(--pm-bad)'},
  problemAct: {marginBlockStart: 10},
  pass: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingBlock: 5,
    fontSize: 15,
    lineHeight: '21px',
  },
  passMark: {display: 'inline-flex', color: 'var(--pm-ok)'},
  forecast: {margin: 0, display: 'grid', rowGap: 14, marginBlockStart: 12},
  forecastRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, fontSize: 15, lineHeight: '21px'},
  forecastValue: {margin: 0, fontWeight: 650},
  bar: {
    gridColumn: '1 / -1',
    height: 8,
    marginBlockStart: 6,
    borderRadius: 4,
    backgroundColor: 'var(--color-neutral)',
    overflow: 'hidden',
  },
  barFill: {
    display: 'block',
    height: '100%',
    borderRadius: 4,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
  },
  landing: {display: 'flex', justifyContent: 'space-between', paddingBlock: 5, fontSize: 15, lineHeight: '21px'},

  // ---- send ----
  confirm: {display: 'flex', flexDirection: 'column', gap: 18, padding: 16},
  confirmText: {margin: 0, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},
  confirmEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

/** The email's own two palettes, for light and dark inboxes. */
const MAIL_LIGHT = {
  '--m-page': '#FFFFFF',
  '--m-ink': '#1C2320',
  '--m-soft': '#646C68',
  '--m-line': '#E8EAE8',
  '--m-button': '#143B34',
  '--m-on-button': '#FFFFFF',
} as CSSProperties;
const MAIL_DARK = {
  '--m-page': '#171B1A',
  '--m-ink': '#EEF2F0',
  '--m-soft': '#A2ABA7',
  '--m-line': '#2C3331',
  '--m-button': '#F7B9A0',
  '--m-on-button': '#2D1108',
} as CSSProperties;

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="9" fill="#FFC02E" />
      <path d="M5 11.500c4.500-.5 7.500 1.500 10 5.500 2.500-4 5.500-6 10-5.500-3.500 1.500-6 5-10 10.500-4-5.500-6.500-9-10-10.500Z" fill="#291B00" />
    </svg>
  );
}

/** Every dot is 40 contacts. Filled ones will get this email. */
function Crowd({share}: {share: number}) {
  const columns = 31;
  const total = 310;
  const lit = Math.round(share * total);
  return (
    <svg viewBox={\`0 0 \${columns * 11 - 3} 107\`} aria-hidden="true" {...stylex.props(s.dots)}>
      {Array.from({length: total}, (_, i) => {
        const column = Math.floor(i / 10);
        return (
          <circle
            key={i}
            cx={column * 11 + 4}
            cy={(i % 10) * 11 + 4}
            r="3.600"
            style={{fill: i < lit ? 'var(--color-accent)' : 'var(--pm-dot)'}}
          />
        );
      })}
    </svg>
  );
}

function CoffeeArt() {
  return (
    <svg viewBox="0 0 640 270" aria-hidden="true" {...stylex.props(s.hero)}>
      <rect width="640" height="270" fill="#F7B9A0" />
      <circle cx="456" cy="118" r="74" fill="#F2673F" />
      <path d="M0 206c104-34 206-30 320-6s214 22 320-8v78H0Z" fill="#1F574C" />
      <path d="M0 236c116-26 214-18 326-4s206 10 314-10v48H0Z" fill="#143B34" />
      <g transform="translate(150 34)">
        <path d="M12 22h116l8 176a10 10 0 0 1-10 10H14a10 10 0 0 1-10-10Z" fill="#FFF6EC" />
        <path d="M12 22 18 4h104l6 18Z" fill="#E9DCCB" />
        <rect x="22" y="58" width="96" height="104" rx="8" fill="#F2673F" />
        <circle cx="70" cy="98" r="22" fill="#FFD9A0" />
        <path d="M22 122c18-8 32-8 48 0s32 8 48 0v32a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8Z" fill="#143B34" />
        <text x="70" y="186" fontSize="15" fontWeight="700" fill="#143B34" textAnchor="middle" fontFamily="Georgia, serif">Gedeb</text>
      </g>
      <g transform="translate(330 128)">
        <path d="M0 12h78l-8 84a10 10 0 0 1-10 9H18a10 10 0 0 1-10-9Z" fill="#FFFFFF" opacity="0.94" />
        <path d="M4 38h70l-5 56a7 7 0 0 1-7 6H17a7 7 0 0 1-7-6Z" fill="#8A3F1D" />
        <rect x="16" y="28" width="20" height="20" rx="4" fill="#FFE9DD" opacity="0.8" transform="rotate(-9 26 38)" />
        <rect x="42" y="32" width="18" height="18" rx="4" fill="#FFE9DD" opacity="0.65" transform="rotate(12 51 41)" />
        <path d="M54 12 66-22" stroke="#143B34" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

interface EmailProps {
  message: Message;
  subject: string;
  reader: string;
  isPhone: boolean;
  isDark: boolean;
  hasPictures: boolean;
  time: string;
  onEdit: (target: string) => void;
}

function Email({message, subject, reader, isPhone, isDark, hasPictures, time, onEdit}: EmailProps) {
  const fill = (text: string) => text.split(NAME).join(reader);
  return (
    <article
      aria-label="Email preview"
      {...stylex.props(s.mail, isPhone && s.mailPhone)}
      style={isDark ? MAIL_DARK : MAIL_LIGHT}>
      <div {...stylex.props(s.inbox)}>
        <span aria-hidden="true" {...stylex.props(s.sender)}>
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path d="M12 3v18M6 8h12M8 21c-3-2-4-5-3-8M16 21c3-2 4-5 3-8" fill="none" stroke="#F7B9A0" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </span>
        <span {...stylex.props(s.grow)}>
          <span {...stylex.props(s.mailFrom)}>Halyard Coffee</span>
          <span {...stylex.props(s.mailSubject, s.editable)} onClick={() => onEdit('subject')}>
            {fill(subject) || 'No subject'}
          </span>
          <span {...stylex.props(s.mailPreview)}>
            {fill(message.preview) || fill(message.body)}
          </span>
        </span>
        <span {...stylex.props(s.mailTime)}>{time}</span>
      </div>
      <div {...stylex.props(s.mailBody)}>
        {hasPictures ? (
          <CoffeeArt />
        ) : (
          <div {...stylex.props(s.copy)} style={{paddingBlockEnd: 0}}>
            <span {...stylex.props(s.mailPreview)} style={{whiteSpace: 'normal'}}>
              {message.alt || 'Picture with no description'}
            </span>
          </div>
        )}
        <div {...stylex.props(s.copy, isPhone && s.copyPhone)}>
          <h2 {...stylex.props(s.mailTitle, s.editable)} onClick={() => onEdit('headline')}>
            {fill(message.headline)}
          </h2>
          <p {...stylex.props(s.mailText, s.editable)} onClick={() => onEdit('body')}>
            {fill(message.body)}
          </p>
          {message.button.trim() !== '' && (
            <span {...stylex.props(s.mailButton)} onClick={() => onEdit('button')}>
              {message.button}
            </span>
          )}
        </div>
        <div {...stylex.props(s.mailFoot, isPhone && s.copyPhone)}>
          Halyard Coffee, 41 Wharf Street, Portland, Maine
          <br />
          <span style={{textDecoration: 'underline'}}>Unsubscribe</span>
        </div>
      </div>
    </article>
  );
}

// ============= PAGE =============

type Pane = 'edit' | 'email' | 'checks';

export default function EmailCampaignBuilderTemplate() {
  const isWide = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [tab, setTab] = useState('audience');
  const [pane, setPane] = useState<Pane>('email');
  const [rules, setRules] = useState<Rule[]>([
    {id: 1, field: 'opened', value: '60'},
    {id: 2, field: 'bought', value: '1'},
  ]);
  const [nextRule, setNextRule] = useState(3);
  const [message, setMessage] = useState(START);
  const [hasTest, setHasTest] = useState(false);
  const [testShare, setTestShare] = useState(20);
  const [version, setVersion] = useState('a');
  const [day, setDay] = useState<DayId>('tue');
  const [hour, setHour] = useState(10);
  const [reader, setReader] = useState('Dana');
  const [device, setDevice] = useState('desktop');
  const [isDark, setIsDark] = useState(false);
  const [hasPictures, setHasPictures] = useState(true);
  const [isAsking, setIsAsking] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);

  const {matched, reachable, places} = useMemo(() => {
    const found = CONTACTS.filter(contact =>
      rules.every(rule => FIELDS[rule.field].test(contact, rule.value)),
    );
    return {
      matched: found.length,
      reachable: found.filter(contact => !contact.isOut).length,
      places: FIELDS.country.options.map(place => ({
        ...place,
        people: found.filter(contact => !contact.isOut && contact.country === place.value).length,
      })),
    };
  }, [rules]);

  const checks = runChecks(message);
  const problems = checks.filter(check => !check.ok);
  const score = 100 - problems.reduce((sum, check) => sum + check.cost, 0);
  const inboxShare = Math.min(0.99, 0.5 + score / 205);
  const opens = reachable * inboxShare * rateAt(day, hour);
  const clicks = opens * (message.button.trim() ? 0.21 : 0.04);
  const testers = Math.round((reachable * testShare) / 100 / 2) * 2;

  const edit = (patch: Partial<Message>) => setMessage(prev => ({...prev, ...patch}));
  const goTo = (target: string) => {
    setTab('message');
    setPane('edit');
    // The field mounts with the tab, so focus it on the next frame.
    window.requestAnimationFrame(() => document.getElementById(\`mail-\${target}\`)?.focus());
  };
  const changeRule = (id: number, patch: Partial<Rule>) =>
    setRules(prev => prev.map(rule => (rule.id === id ? {...rule, ...patch} : rule)));
  const unused = FIELD_IDS.filter(field => !rules.some(rule => rule.field === field));

  const when = \`\${DAYS[day].name} at \${hourName(hour)}\`;

  // ---- editors ----
  const audience = (
    <div {...stylex.props(s.editor)}>
      <section aria-label="Audience size">
        <p aria-live="polite" {...stylex.props(s.big)}>
          {count(reachable)} people
        </p>
        <span {...stylex.props(s.small)}>
          {count(matched)} of {count(CONTACTS.length)} match. {count(matched - reachable)} of them
          unsubscribed.
        </span>
        <Crowd share={reachable / CONTACTS.length} />
      </section>
      <section aria-label="Who gets it">
        <h2 {...stylex.props(s.h2)}>Everyone who</h2>
        {rules.length === 0 && (
          <p {...stylex.props(s.small)} style={{margin: '6px 0 0'}}>
            is on your list. Add a rule to narrow it down.
          </p>
        )}
        <ul {...stylex.props(s.rules)}>
          {rules.map(rule => (
            <li key={rule.id} {...stylex.props(s.rule)}>
              <Selector
                label="Rule"
                isLabelHidden
                width="100%"
                value={rule.field}
                onChange={value =>
                  changeRule(rule.id, {
                    field: value as FieldId,
                    value: FIELDS[value as FieldId].options[0].value,
                  })
                }
                options={FIELD_IDS.filter(
                  field => field === rule.field || unused.includes(field),
                ).map(field => ({value: field, label: FIELDS[field].name}))}
              />
              <Selector
                label={FIELDS[rule.field].name}
                isLabelHidden
                width="100%"
                value={rule.value}
                onChange={value => changeRule(rule.id, {value})}
                options={FIELDS[rule.field].options}
              />
              <IconButton
                label={\`Remove \${FIELDS[rule.field].name}\`}
                size="sm"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => setRules(prev => prev.filter(item => item.id !== rule.id))}
              />
            </li>
          ))}
        </ul>
        {unused.length > 0 && (
          <div style={{marginBlockStart: 8}}>
            <Button
              label="Add a rule"
              icon={<Icon icon={PlusIcon} size="sm" />}
              onClick={() => {
                setRules(prev => [
                  ...prev,
                  {id: nextRule, field: unused[0], value: FIELDS[unused[0]].options[0].value},
                ]);
                setNextRule(nextRule + 1);
              }}
            />
          </div>
        )}
      </section>
      {reachable > 0 && !rules.some(rule => rule.field === 'country') && (
        <section aria-label="Where they live">
          <h2 {...stylex.props(s.h2)}>Where they live</h2>
          <dl {...stylex.props(s.forecast)}>
            {places.map(place => (
              <div key={place.value} {...stylex.props(s.forecastRow)}>
                <dt {...stylex.props(s.quiet)}>{place.label}</dt>
                <dd {...stylex.props(s.forecastValue)}>{count(place.people)}</dd>
                <span aria-hidden="true" {...stylex.props(s.bar)}>
                  <span
                    {...stylex.props(s.barFill)}
                    style={{width: \`\${(place.people / reachable) * 100}%\`}}
                  />
                </span>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );

  const field = (
    id: keyof Message,
    label: string,
    extra: {placeholder?: string; description?: string} = {},
  ) => (
    <TextInput
      id={\`mail-\${id}\`}
      label={label}
      width="100%"
      value={message[id]}
      onChange={value => edit({[id]: value})}
      {...extra}
    />
  );

  const writing = (
    <div {...stylex.props(s.editor)}>
      {field('subject', hasTest ? 'Subject A' : 'Subject')}
      <div {...stylex.props(s.insert)}>
        <Button
          label="Add their first name"
          size="sm"
          variant="ghost"
          isDisabled={message.subject.includes(NAME)}
          onClick={() => edit({subject: \`\${NAME}, \${message.subject}\`})}
        />
      </div>
      {hasTest && field('second', 'Subject B')}
      <Switch
        label="Try two subjects"
        value={hasTest}
        onChange={value => {
          setHasTest(value);
          setVersion('a');
        }}
      />
      {hasTest && (
        <div {...stylex.props(s.test)}>
          <Slider
            label="People in the test"
            width="100%"
            min={10}
            max={50}
            step={5}
            value={testShare}
            onChange={setTestShare}
            formatValue={value => \`\${value}%\`}
            valueDisplay="text"
          />
          <span {...stylex.props(s.small)}>
            {count(testers / 2)} people see each subject. Four hours later the better one goes to
            the other {count(reachable - testers)}.
          </span>
        </div>
      )}
      {field('preview', 'Preview line')}
      {field('headline', 'Headline')}
      <TextArea
        id="mail-body"
        label="Body"
        width="100%"
        rows={7}
        value={message.body}
        onChange={value => edit({body: value})}
      />
      {field('button', 'Button')}
      {field('alt', 'Picture description', {placeholder: 'What the picture shows'})}
    </div>
  );

  const bestHour = FIRST_HOUR + HOURS.indexOf(Math.max(...HOURS));
  const timing = (
    <div {...stylex.props(s.editor)}>
      <section aria-label="Send time">
        <p {...stylex.props(s.big)}>{hourName(hour)}</p>
        <span {...stylex.props(s.small)}>
          {hour === bestHour
            ? 'When your readers open the most'
            : \`\${Math.round((1 - HOURS[hour - FIRST_HOUR] / HOURS[bestHour - FIRST_HOUR]) * 100)}% fewer opens than \${hourName(bestHour)}\`}
        </span>
      </section>
      <Selector
        label="Day"
        width="100%"
        value={day}
        onChange={value => setDay(value as DayId)}
        options={DAY_IDS.map(id => ({value: id, label: \`\${DAYS[id].name}, \${DAYS[id].date}\`}))}
      />
      <section aria-label="Hour">
        <h2 {...stylex.props(s.h2)} style={{marginBlockEnd: 12}}>
          Share of people who open
        </h2>
        <div role="group" aria-label="Pick an hour" {...stylex.props(s.hours)}>
          {HOURS.map((_, i) => {
            const at = FIRST_HOUR + i;
            const rate = rateAt(day, at);
            return (
              <button
                key={at}
                type="button"
                aria-pressed={at === hour}
                aria-label={\`\${hourName(at)}, \${Math.round(rate * 100)}% open\`}
                title={\`\${hourName(at)}, \${Math.round(rate * 100)}%\`}
                {...stylex.props(s.hour)}
                onClick={() => setHour(at)}>
                <span
                  {...stylex.props(s.hourBar, at === hour && s.hourOn)}
                  style={{height: \`\${(rate / 0.44) * 100}%\`}}
                />
              </button>
            );
          })}
        </div>
        <div aria-hidden="true" {...stylex.props(s.hourAxis)}>
          <span>6 AM</span>
          <span>Noon</span>
          <span>9 PM</span>
        </div>
      </section>
      {hour !== bestHour && (
        <div>
          <Button label={\`Use \${hourName(bestHour)}\`} onClick={() => setHour(bestHour)} />
        </div>
      )}
    </div>
  );

  const editor = (
    <div>
      <div {...stylex.props(s.tabs)}>
        <TabList value={tab} onChange={setTab} aria-label="Campaign" layout="fill" hasDivider>
          <Tab value="audience" label="Audience" />
          <Tab value="message" label="Message" />
          <Tab value="timing" label="Timing" />
        </TabList>
      </div>
      {tab === 'audience' ? audience : tab === 'message' ? writing : timing}
    </div>
  );

  const email = (
    <div {...stylex.props(s.stage)}>
      <div {...stylex.props(s.stageBar)}>
        <Selector
          label="Preview as"
          isLabelHidden
          variant="ghost"
          value={reader}
          onChange={setReader}
          options={READERS.map(person => ({value: person.id, label: \`As \${person.id} sees it\`}))}
        />
        <div {...stylex.props(s.stageTools)}>
          {hasTest && (
            <SegmentedControl label="Subject" value={version} onChange={setVersion}>
              <SegmentedControlItem value="a" label="A" />
              <SegmentedControlItem value="b" label="B" />
            </SegmentedControl>
          )}
          <Button
            label={hasPictures ? 'Hide pictures' : 'Show pictures'}
            variant="ghost"
            onClick={() => setHasPictures(!hasPictures)}
          />
          <IconButton
            label={isDark ? 'Show a light inbox' : 'Show a dark inbox'}
            tooltip={isDark ? 'Light inbox' : 'Dark inbox'}
            variant="ghost"
            icon={<Icon icon={isDark ? SunIcon : MoonIcon} size="sm" />}
            onClick={() => setIsDark(!isDark)}
          />
          {!isPhone && (
            <SegmentedControl label="Screen" value={device} onChange={setDevice}>
              <SegmentedControlItem
                value="desktop"
                label="Computer"
                isLabelHidden
                icon={<Icon icon={MonitorIcon} size="sm" />}
              />
              <SegmentedControlItem
                value="phone"
                label="Phone"
                isLabelHidden
                icon={<Icon icon={SmartphoneIcon} size="sm" />}
              />
            </SegmentedControl>
          )}
        </div>
      </div>
      <Email
        message={message}
        subject={hasTest && version === 'b' ? message.second : message.subject}
        reader={reader}
        isPhone={isPhone || device === 'phone'}
        isDark={isDark}
        hasPictures={hasPictures}
        time={hourName(hour)}
        onEdit={goTo}
      />
    </div>
  );

  const ringColor = score >= 90 ? 'var(--pm-ok)' : score >= 75 ? 'var(--color-accent)' : 'var(--pm-bad)';
  const inboxes: Array<[string, string]> = [
    ['Gmail', score >= 90 ? 'Inbox' : score >= 70 ? 'Promotions' : 'Spam'],
    ['Outlook', score >= 75 ? 'Inbox' : 'Junk'],
    ['Apple Mail', score >= 65 ? 'Inbox' : 'Junk'],
  ];
  const report: ReactNode = (
    <div {...stylex.props(s.checks)}>
      <section aria-label="Delivery">
        <div {...stylex.props(s.score)}>
          <div {...stylex.props(s.ring)}>
            <svg viewBox="0 0 92 92" aria-hidden="true" {...stylex.props(s.ringSvg)}>
              <circle cx="46" cy="46" r="40" {...stylex.props(s.ringTrack)} />
              <circle
                cx="46"
                cy="46"
                r="40"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={100 - score}
                {...stylex.props(s.ringFill)}
                style={{stroke: ringColor}}
              />
            </svg>
            <span {...stylex.props(s.ringText)}>{score}</span>
          </div>
          <h2 aria-live="polite" {...stylex.props(s.scoreTitle)}>
            {problems.length === 0
              ? 'It should reach the inbox'
              : problems.length === 1
                ? 'One thing could hold it back'
                : \`\${problems.length} things could hold it back\`}
          </h2>
        </div>
        <ul {...stylex.props(s.checkList)}>
          {problems.map(check => (
            <li key={check.id} {...stylex.props(s.problem)}>
              <span {...stylex.props(s.problemTitle)}>{check.title}</span>
              {check.detail}
              {check.fix && (
                <div {...stylex.props(s.problemAct)}>
                  <Button
                    label={check.fix.label}
                    size="sm"
                    onClick={() => {
                      if (check.fix?.patch) edit(check.fix.patch);
                      else if (check.fix) goTo(check.fix.target);
                    }}
                  />
                </div>
              )}
            </li>
          ))}
          {checks
            .filter(check => check.ok)
            .map(check => (
              <li key={check.id} {...stylex.props(s.pass)}>
                <span {...stylex.props(s.passMark)}>
                  <Icon icon={CheckIcon} size="sm" color="inherit" />
                </span>
                {check.title}
              </li>
            ))}
        </ul>
      </section>
      <section aria-label="Where it lands">
        <h2 {...stylex.props(s.h2)}>Where it lands</h2>
        <div style={{marginBlockStart: 6}}>
          {inboxes.map(([name, place]) => (
            <div key={name} {...stylex.props(s.landing)}>
              <span {...stylex.props(s.quiet)}>{name}</span>
              <strong style={{fontWeight: 650}}>{place}</strong>
            </div>
          ))}
        </div>
      </section>
      <section aria-label="What to expect">
        <h2 {...stylex.props(s.h2)}>What to expect</h2>
        <dl {...stylex.props(s.forecast)}>
          {[
            {name: 'Reach the inbox', value: reachable * inboxShare},
            {name: 'Open it', value: opens},
            {name: \`Tap “\${message.button || 'a link'}”\`, value: clicks},
          ].map(item => (
            <div key={item.name} {...stylex.props(s.forecastRow)}>
              <dt {...stylex.props(s.quiet)}>{item.name}</dt>
              <dd {...stylex.props(s.forecastValue)}>{count(item.value)}</dd>
              <span aria-hidden="true" {...stylex.props(s.bar)}>
                <span
                  {...stylex.props(s.barFill)}
                  style={{width: \`\${reachable > 0 ? (item.value / reachable) * 100 : 0}%\`}}
                />
              </span>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );

  const shownPane: Pane = !isPhone && pane === 'edit' ? 'email' : pane;
  const middle =
    isWide || shownPane === 'email' ? email : shownPane === 'checks' ? report : editor;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Summer roast
                </Heading>
                <span {...stylex.props(s.small)}>{isScheduled ? \`Goes out \${when}\` : 'Draft'}</span>
              </div>
              {isScheduled ? (
                <Button label="Back to draft" onClick={() => setIsScheduled(false)} />
              ) : (
                <Button
                  label={isPhone ? 'Schedule' : \`Schedule for \${when}\`}
                  variant="primary"
                  isDisabled={reachable === 0}
                  onClick={() => setIsAsking(true)}
                />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={384} padding={0} role="region" label="Editor">
              {editor}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Preview">
            {!isWide && (
              <div {...stylex.props(s.switchBar)}>
                <SegmentedControl
                  label="Show"
                  layout="fill"
                  value={shownPane}
                  onChange={value => setPane(value as Pane)}>
                  {isPhone ? <SegmentedControlItem value="edit" label="Edit" /> : null}
                  <SegmentedControlItem value="email" label="Email" />
                  <SegmentedControlItem value="checks" label={\`Checks, \${score}\`} />
                </SegmentedControl>
              </div>
            )}
            {middle}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel
              hasDivider
              width={316}
              padding={0}
              role="complementary"
              label="Delivery and forecast">
              {report}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Dialog isOpen={isAsking} onOpenChange={setIsAsking} width={440} purpose="form">
        <DialogHeader title={\`Send \${when}?\`} onOpenChange={setIsAsking} />
        <div {...stylex.props(s.confirm)}>
          <p {...stylex.props(s.confirmText)}>
            It goes to {count(reachable)} people, and about {count(opens)} should open it.
            {problems.length > 0 &&
              \` \${problems.length === 1 ? 'One check is' : \`\${problems.length} checks are\`} still open.\`}
          </p>
          <div {...stylex.props(s.confirmEnd)}>
            <Button label="Not yet" variant="ghost" onClick={() => setIsAsking(false)} />
            <Button
              label="Schedule it"
              variant="primary"
              onClick={() => {
                setIsScheduled(true);
                setIsAsking(false);
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};