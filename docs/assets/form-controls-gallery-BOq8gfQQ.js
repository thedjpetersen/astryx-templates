var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Form Controls Gallery: twelve Astryx inputs on a measuring bench, and the
 * same twelve put together as one working booking form.
 *
 * Frame: LayoutHeader (name, bench / form switch, reset) | LayoutContent: a
 * 212 list of controls, the bench, and a 304 column of settings. The bench
 * measures the real rendered control, so the red lines and the numbers beside
 * them always tell the truth about what is on screen.
 *
 * One \`values\` object holds what every control contains and one \`look\` object
 * holds how they are drawn. The bench, the size sheet, the code and the form
 * all read those two, so typing in any of them types in all of them.
 *
 * Responsive contract:
 * - >=1180px: list | bench | settings, each scrolling on its own.
 * - 820-1179px: list | bench, with the settings under the bench.
 * - <820px: one column. The list becomes a Selector at the top.
 *
 * Container policy: the bench is the only drawn surface. Settings and lists sit
 * on the page.
 *
 * Color policy: tokens for chrome. One red, used only for measurements.
 *
 * Fixture policy: one pottery studio. No clocks, randomness, or network assets.
 */

import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MultiSelector} from '@astryxdesign/core/MultiSelector';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Tokenizer} from '@astryxdesign/core/Tokenizer';
import {createStaticSource, Typeahead, type SearchableItem} from '@astryxdesign/core/Typeahead';
import {CheckIcon, RotateCcwIcon} from 'lucide-react';

// ============= FIXTURES =============

type ControlId =
  | 'TextInput'
  | 'TextArea'
  | 'NumberInput'
  | 'Selector'
  | 'RadioList'
  | 'Typeahead'
  | 'MultiSelector'
  | 'Tokenizer'
  | 'CheckboxInput'
  | 'Switch'
  | 'Slider'
  | 'DateInput';
type Size = 'sm' | 'md' | 'lg';
type Status = 'none' | 'success' | 'warning' | 'error';
type Prop = 'description' | 'isRequired' | 'isOptional' | 'isDisabled' | 'isReadOnly' | 'isLoading' | 'hasClear';

const PEOPLE: SearchableItem[] = [
  'Ines Duarte',
  'Ivo Petrov',
  'Hana Sato',
  'Marcus Bell',
  'Nadia Rahman',
  'Oskar Lind',
  'Priya Raman',
  'Ruth Okafor',
].map(name => ({id: name, label: name}));

const TOPICS: SearchableItem[] = ['Bowls', 'Cylinders', 'Glazing', 'Handles', 'Lids', 'Plates', 'Raku', 'Trimming'].map(name => ({
  id: name,
  label: name,
}));

const ROOMS = [
  {value: 'wheel', label: 'Wheel room', description: '8 wheels'},
  {value: 'hand', label: 'Hand-building room', description: '14 seats'},
  {value: 'yard', label: 'Yard', description: 'Raku only, dry days'},
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Values {
  title: string;
  notes: string;
  seats: number;
  room: string;
  level: string;
  teacher: SearchableItem | null;
  days: string[];
  topics: SearchableItem[];
  agree: boolean;
  remind: boolean;
  hours: number;
  start: ISODateString | undefined;
}

const START: Values = {
  title: 'Throwing for beginners',
  notes: 'Please put wheel 3 by the window. Clara needs the low stool.',
  seats: 8,
  room: 'wheel',
  level: 'new',
  teacher: PEOPLE[0],
  days: ['Tuesday', 'Thursday'],
  topics: [TOPICS[1], TOPICS[0]],
  agree: true,
  remind: true,
  hours: 2.5,
  start: '2027-03-09',
};

interface Look {
  size: Size;
  status: Status;
  props: Prop[];
  width: number;
}

const START_LOOK: Look = {size: 'md', status: 'none', props: ['description'], width: 320};

interface Meta {
  key: keyof Values;
  label: string;
  use: string;
  help: string;
  /** What the message says when the field is not right. */
  messages: Record<Exclude<Status, 'none'>, string>;
  sizes: Size[];
  supports: Prop[];
}

const ALL_SIZES: Size[] = ['sm', 'md', 'lg'];
const TWO_SIZES: Size[] = ['sm', 'md'];

const META: Record<ControlId, Meta> = {
  TextInput: {
    key: 'title',
    label: 'Class name',
    use: 'One line of text.',
    help: 'This is what people see on the calendar.',
    messages: {success: 'Nobody else is using this name.', warning: 'There is a class with a similar name.', error: 'Give the class a name.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isReadOnly', 'isLoading', 'hasClear'],
  },
  TextArea: {
    key: 'notes',
    label: 'Notes for the teacher',
    use: 'More than one line of text.',
    help: 'Only the teacher sees this.',
    messages: {success: 'Sent to Ines.', warning: 'Ines may not see this before class.', error: 'Keep it under 300 characters.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isReadOnly', 'isLoading'],
  },
  NumberInput: {
    key: 'seats',
    label: 'Seats',
    use: 'A number people know by heart.',
    help: 'The wheel room has 8 wheels.',
    messages: {success: 'That fits the room.', warning: 'The room will be full.', error: 'The wheel room only seats 8.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isReadOnly'],
  },
  Selector: {
    key: 'room',
    label: 'Room',
    use: 'One choice from a list of about 4 to 15.',
    help: 'Rooms already taken that day are left out.',
    messages: {success: 'The room is free.', warning: 'Another class ends 10 minutes before.', error: 'Someone booked this room first.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isReadOnly', 'isLoading'],
  },
  RadioList: {
    key: 'level',
    label: 'Who is it for?',
    use: 'One choice from 2 to 5, all worth seeing.',
    help: 'We show this next to the class name.',
    messages: {success: 'Good match for the topics.', warning: 'Most people who come are new.', error: 'Choose a level.'},
    sizes: TWO_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled'],
  },
  Typeahead: {
    key: 'teacher',
    label: 'Teacher',
    use: 'One choice from a list too long to scroll.',
    help: 'Start typing a name.',
    messages: {success: 'Ines is free on both days.', warning: 'Ines teaches until 5 PM.', error: 'Ines is away that week.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'hasClear'],
  },
  MultiSelector: {
    key: 'days',
    label: 'Days',
    use: 'Several choices from a short, fixed list.',
    help: 'The class repeats every week.',
    messages: {success: 'The room is free on both days.', warning: 'March 25 is a holiday.', error: 'Choose at least one day.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isReadOnly', 'isLoading', 'hasClear'],
  },
  Tokenizer: {
    key: 'topics',
    label: 'Topics',
    use: 'Several choices from a list too long to scroll.',
    help: 'People can search classes by topic.',
    messages: {success: 'Three people are waiting for this.', warning: 'Glazing needs the kiln booked too.', error: 'Add at least one topic.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'hasClear'],
  },
  CheckboxInput: {
    key: 'agree',
    label: 'I will clean the wheels after class',
    use: 'A yes that is sent with the form.',
    help: 'Allow about 15 minutes.',
    messages: {success: 'Thank you.', warning: 'The next class starts right after.', error: 'We need this before you can book.'},
    sizes: TWO_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isReadOnly', 'isLoading'],
  },
  Switch: {
    key: 'remind',
    label: 'Remind people the day before',
    use: 'On or off, right away.',
    help: 'Sent by email at 9 AM.',
    messages: {success: 'The first one goes out March 8.', warning: 'Two people have no email address.', error: 'We could not turn this on.'},
    sizes: TWO_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isLoading'],
  },
  Slider: {
    key: 'hours',
    label: 'Length',
    use: 'A rough amount, easier to feel than to type.',
    help: 'Most classes run 2 to 3 hours.',
    messages: {success: 'That leaves time to clean.', warning: 'This runs into the evening class.', error: 'The studio closes at 9 PM.'},
    sizes: ['md'],
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled'],
  },
  DateInput: {
    key: 'start',
    label: 'First class',
    use: 'One day on the calendar.',
    help: 'We are open from March 1.',
    messages: {success: 'The room is free that day.', warning: 'That is only 5 days away.', error: 'The studio is closed that day.'},
    sizes: ALL_SIZES,
    supports: ['description', 'isRequired', 'isOptional', 'isDisabled', 'isLoading', 'hasClear'],
  },
};

const GROUPS: {title: string; ids: ControlId[]}[] = [
  {title: 'Type it', ids: ['TextInput', 'TextArea', 'NumberInput']},
  {title: 'Pick one', ids: ['Selector', 'RadioList', 'Typeahead']},
  {title: 'Pick several', ids: ['MultiSelector', 'Tokenizer']},
  {title: 'Set it', ids: ['CheckboxInput', 'Switch', 'Slider', 'DateInput']},
];

const IDS: ControlId[] = GROUPS.flatMap(group => group.ids);

const PROP_NAMES: Record<Prop, string> = {
  description: 'Help text',
  isRequired: 'Required',
  isOptional: 'Optional',
  isDisabled: 'Disabled',
  isReadOnly: 'Read only',
  isLoading: 'Loading',
  hasClear: 'Clear button',
};

const SIZE_NAMES: Record<Size, string> = {sm: 'Small', md: 'Medium', lg: 'Large'};
const SIZE_LETTERS: Record<Size, string> = {sm: 'S', md: 'M', lg: 'L'};

// ============= STYLES =============

const PALETTE = {
  '--fc-red': 'light-dark(#D4145A, #FF7FA9)',
  '--fc-bench': 'light-dark(#F4F6F9, #17181B)',
  '--fc-dot': 'light-dark(#CBD3DE, #34373D)',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1012)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F1012)',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const NO_SETTINGS = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 819px)';
const HOVER = '@media (hover: hover)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, rowGap: 10, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11, flexGrow: 1, flexBasis: 0, minWidth: 190},
  titleText: {fontSize: 16, lineHeight: '22px'},
  views: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  headEnd: {display: 'flex', justifyContent: 'flex-end', flexGrow: {default: 1, [PHONE]: 0}, flexBasis: {default: 0, [PHONE]: 'auto'}},

  // ---- frame ----
  frame: {
    display: 'grid',
    height: {default: '100%', [PHONE]: 'auto'},
    gridTemplateColumns: {default: '212px minmax(0, 1fr) 304px', [NO_SETTINGS]: '212px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
  },
  rail: {
    display: {default: 'block', [PHONE]: 'none'},
    height: '100%',
    overflowY: 'auto',
    boxSizing: 'border-box',
    paddingBlock: 20,
    paddingInline: 12,
    borderInlineEndWidth: '1px',
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  group: {marginBlockEnd: 18},
  groupTitle: {paddingInline: 10, paddingBlockEnd: 4, fontSize: 13, lineHeight: '20px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 34,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  itemOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  glyph: {flexShrink: 0, color: 'var(--color-text-secondary)'},
  glyphOn: {color: 'var(--color-text-primary)'},

  main: {height: {default: '100%', [PHONE]: 'auto'}, overflowY: {default: 'auto', [PHONE]: 'visible'}, minWidth: 0},
  jump: {display: {default: 'none', [PHONE]: 'block'}, paddingInline: 16, paddingBlockStart: 16},

  // ---- intro ----
  intro: {paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: {default: 26, [PHONE]: 18}, paddingBlockEnd: 18},
  introName: {margin: 0, fontSize: {default: 28, [PHONE]: 24}, lineHeight: {default: '34px', [PHONE]: '30px'}, fontWeight: 600, letterSpacing: '-0.02em'},
  introUse: {margin: 0, marginBlockStart: 4, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)'},

  // ---- bench ----
  bench: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    minHeight: {default: 264, [PHONE]: 240},
    marginInline: {default: 32, [PHONE]: 0},
    paddingBlock: 64,
    paddingInlineStart: {default: 72, [PHONE]: 50},
    paddingInlineEnd: {default: 72, [PHONE]: 20},
    borderRadius: {default: 18, [PHONE]: 0},
    backgroundColor: 'var(--fc-bench)',
    backgroundImage: 'radial-gradient(circle, var(--fc-dot) 1px, transparent 1.2px)',
    backgroundSize: '16px 16px',
    backgroundPosition: 'center',
  },
  // A plain halo keeps the dots from running through the label.
  specimen: {position: 'relative', maxWidth: '100%', backgroundColor: 'var(--fc-bench)', boxShadow: '0 0 0 10px var(--fc-bench)'},
  specimenWidth: (width: number) => ({width}),
  redlines: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible', color: 'var(--fc-red)'},
  redText: {fill: 'var(--fc-red)', fontSize: 12, fontWeight: 600, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},

  // ---- lower sections ----
  section: {paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: 32},
  sectionLast: {paddingBlockEnd: 56},
  sectionTitle: {margin: 0, marginBlockEnd: 12, fontSize: 17, lineHeight: '24px', fontWeight: 600},

  sheet: {display: 'grid', columnGap: 24, rowGap: {default: 22, [PHONE]: 6}, alignItems: 'start'},
  sheetThree: {gridTemplateColumns: {default: '84px repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}},
  sheetTwo: {gridTemplateColumns: {default: '84px repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}},
  sheetOne: {gridTemplateColumns: {default: '84px minmax(0, 420px)', [PHONE]: 'minmax(0, 1fr)'}},
  sheetHead: {display: {default: 'block', [PHONE]: 'none'}, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sheetRow: {fontSize: 14, lineHeight: '20px', paddingBlockStart: {default: 5, [PHONE]: 12}, color: 'var(--color-text-secondary)'},
  sheetCell: {display: {default: 'block', [PHONE]: 'none'}, minWidth: 0},
  sheetCellOn: {display: 'block'},

  // ---- settings ----
  settings: {
    boxSizing: 'border-box',
    height: {default: '100%', [NO_SETTINGS]: 'auto'},
    overflowY: {default: 'auto', [NO_SETTINGS]: 'visible'},
    gridColumn: {default: 'auto', [NO_SETTINGS]: '1 / -1'},
    paddingBlock: 24,
    paddingInline: {default: 24, [PHONE]: 16},
    borderInlineStartWidth: {default: '1px', [NO_SETTINGS]: '0px'},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  settingsInline: {paddingBlockStart: 24, paddingBlockEnd: 0, paddingInline: {default: 32, [PHONE]: 16}, borderInlineStartWidth: '0px', height: 'auto'},
  setting: {marginBlockEnd: 22},
  settingLabel: {marginBlockEnd: 8, fontSize: 14, lineHeight: '20px', fontWeight: 500},
  switches: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [NO_SETTINGS]: 'repeat(auto-fill, minmax(150px, 1fr))'}, rowGap: 12, columnGap: 28},
  facts: {margin: 0, paddingBlockStart: 18, borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  fact: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBlock: 5, fontSize: 14, lineHeight: '20px'},
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {display: 'inline-flex', alignItems: 'center', gap: 7, margin: 0, color: 'var(--color-text-primary)'},
  factRed: {color: 'var(--fc-red)', fontWeight: 600},
  swatch: {width: 14, height: 14, borderRadius: 4, borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--color-border)'},
  swatchColor: (backgroundColor: string) => ({backgroundColor}),

  // ---- the form ----
  formPage: {height: '100%', overflowY: 'auto', boxSizing: 'border-box', paddingBlock: {default: 40, [PHONE]: 20}, paddingInline: {default: 32, [PHONE]: 16}},
  form: {display: 'grid', gridTemplateColumns: {default: '1fr 1fr', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 24, maxWidth: 720, marginInline: 'auto'},
  wide: {gridColumn: '1 / -1'},
  formTitle: {margin: 0, fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em'},
  formSizes: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap'},
  formEnd: {display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', paddingBlockEnd: 32},
  formNote: {fontSize: 14, lineHeight: '20px'},
  formNoteBad: {color: 'var(--color-text-error)'},
  formNoteGood: {display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-text-success)'},
});

// ============= MARKS AND GLYPHS =============

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="34" height="34" rx="9" fill="var(--color-accent)" />
      <rect x="8" y="12" width="18" height="10" rx="4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" />
      <path d="M13 15v4" stroke="var(--fc-red)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

const box = {fill: 'none', stroke: 'currentColor', strokeWidth: 1.6} as const;
const line = {...box, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;

/** Each control drawn at 18px, so the list can be read by shape. */
const GLYPHS: Record<ControlId, ReactNode> = {
  TextInput: (
    <>
      <rect x="1" y="4.5" width="16" height="9" rx="2.5" {...box} />
      <path d="M4.5 7.5v3" {...line} />
    </>
  ),
  TextArea: (
    <>
      <rect x="1" y="2" width="16" height="14" rx="2.5" {...box} />
      <path d="M4.5 6h9M4.5 9h5" {...line} />
    </>
  ),
  NumberInput: (
    <>
      <rect x="1" y="4.5" width="16" height="9" rx="2.5" {...box} />
      <path d="m10.8 8 1.7-1.6L14.2 8M10.8 10.2l1.7 1.6 1.7-1.6" {...line} strokeWidth="1.3" />
    </>
  ),
  Selector: (
    <>
      <rect x="1" y="4.5" width="16" height="9" rx="2.5" {...box} />
      <path d="m10 8 2 2 2-2" {...line} />
    </>
  ),
  RadioList: (
    <>
      <circle cx="4.5" cy="5" r="3" {...box} />
      <circle cx="4.5" cy="5" r="1" fill="currentColor" />
      <circle cx="4.5" cy="13.5" r="3" {...box} />
      <path d="M10.5 5H17M10.5 13.5H17" {...line} />
    </>
  ),
  Typeahead: (
    <>
      <circle cx="7.5" cy="7.5" r="5" {...box} />
      <path d="m11.5 11.5 4.5 4.5" {...line} />
    </>
  ),
  MultiSelector: (
    <>
      <path d="m1.5 5 1.8 1.8L6.5 3M1.5 12.8l1.8 1.8 3.2-3.8" {...line} />
      <path d="M10 5h7M10 13h7" {...line} />
    </>
  ),
  Tokenizer: (
    <>
      <rect x="1" y="4.5" width="7" height="9" rx="4" {...box} />
      <rect x="10" y="4.5" width="7" height="9" rx="4" {...box} />
    </>
  ),
  CheckboxInput: (
    <>
      <rect x="2" y="2" width="14" height="14" rx="3.5" {...box} />
      <path d="m5.5 9.2 2.4 2.4 4.6-5" {...line} />
    </>
  ),
  Switch: (
    <>
      <rect x="1" y="4" width="16" height="10" rx="5" {...box} />
      <circle cx="12" cy="9" r="2.4" fill="currentColor" />
    </>
  ),
  Slider: (
    <>
      <path d="M1.5 9h15" {...line} />
      <circle cx="11" cy="9" r="3.2" fill="currentColor" />
    </>
  ),
  DateInput: (
    <>
      <rect x="1.5" y="3" width="15" height="13" rx="2.5" {...box} />
      <path d="M1.5 7.2h15M5.5 1.4v3M12.5 1.4v3" {...line} />
    </>
  ),
};

function Glyph({id, isOn}: {id: ControlId; isOn: boolean}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" {...stylex.props(s.glyph, isOn && s.glyphOn)}>
      {GLYPHS[id]}
    </svg>
  );
}

// ============= THE CONTROLS =============

const PERSON_SOURCE = createStaticSource(PEOPLE);
const TOPIC_SOURCE = createStaticSource(TOPICS);
const hoursText = (hours: number) => \`\${hours} h\`;

type SetValue = <K extends keyof Values>(key: K, value: Values[K]) => void;

interface ControlProps {
  id: ControlId;
  values: Values;
  onValue: SetValue;
  size: Size;
  status: Status;
  props: Prop[];
  isLabelHidden?: boolean;
  /** Shown in place of the stock message for this status. */
  message?: string;
}

/** One of the twelve, drawn with the shared settings it supports. */
function Control({id, values, onValue, size, status, props, isLabelHidden, message}: ControlProps) {
  const meta = META[id];
  const has = (prop: Prop) => props.includes(prop) && meta.supports.includes(prop);
  const base = {
    label: meta.label,
    isLabelHidden,
    description: has('description') ? meta.help : undefined,
    isRequired: has('isRequired'),
    isOptional: has('isOptional'),
    isDisabled: has('isDisabled'),
    status: status === 'none' ? undefined : {type: status, message: message ?? meta.messages[status]},
  };
  const boxed = {...base, controlClassName: 'fc-control', width: '100%'} as const;
  const small = size === 'sm' ? 'sm' : 'md';

  switch (id) {
    case 'TextInput':
      return (
        <TextInput {...boxed} size={size} value={values.title} onChange={value => onValue('title', value)} placeholder="Name the class" isReadOnly={has('isReadOnly')} isLoading={has('isLoading')} hasClear={has('hasClear')} />
      );
    case 'TextArea':
      return (
        <TextArea {...boxed} size={size} rows={3} value={values.notes} onChange={value => onValue('notes', value)} placeholder="Anything they should know" isReadOnly={has('isReadOnly')} isLoading={has('isLoading')} />
      );
    case 'NumberInput':
      return <NumberInput {...boxed} size={size} min={1} max={20} hasNumberSteppers value={values.seats} onChange={value => onValue('seats', value)} isReadOnly={has('isReadOnly')} />;
    case 'Selector':
      return <Selector {...boxed} size={size} options={ROOMS} value={values.room} onChange={value => onValue('room', value)} isReadOnly={has('isReadOnly')} isLoading={has('isLoading')} />;
    case 'RadioList':
      return (
        <RadioList {...boxed} size={small} value={values.level} onChange={value => onValue('level', value)}>
          <RadioListItem value="new" label="New to clay" />
          <RadioListItem value="some" label="Has thrown before" />
          <RadioListItem value="any" label="Anyone" />
        </RadioList>
      );
    case 'Typeahead':
      return <Typeahead {...boxed} size={size} searchSource={PERSON_SOURCE} hasEntriesOnFocus value={values.teacher} onChange={value => onValue('teacher', value)} placeholder="Search people" hasClear={has('hasClear')} />;
    case 'MultiSelector':
      return (
        <MultiSelector {...boxed} size={size} triggerDisplay="labels" options={DAYS} value={values.days} onChange={value => onValue('days', value)} placeholder="Choose days" isReadOnly={has('isReadOnly')} isLoading={has('isLoading')} hasClear={has('hasClear')} />
      );
    case 'Tokenizer':
      return <Tokenizer {...boxed} size={size} searchSource={TOPIC_SOURCE} hasEntriesOnFocus value={values.topics} onChange={value => onValue('topics', value)} placeholder="Add a topic" hasClear={has('hasClear')} />;
    case 'CheckboxInput':
      return <CheckboxInput {...base} className="fc-control" isLabelHidden={false} size={small} value={values.agree} onChange={value => onValue('agree', value)} isReadOnly={has('isReadOnly')} isLoading={has('isLoading')} />;
    case 'Switch':
      return <Switch {...base} className="fc-control" isLabelHidden={false} labelPosition="start" labelSpacing="spread" width="100%" size={small} value={values.remind} onChange={value => onValue('remind', value)} isLoading={has('isLoading')} />;
    case 'Slider':
      return <Slider {...boxed} min={1} max={5} step={0.5} valueDisplay="text" formatValue={hoursText} value={values.hours} onChange={(value: number) => onValue('hours', value)} />;
    case 'DateInput':
      return (
        <DateInput {...boxed} size={size} min="2027-03-01" value={values.start} onChange={value => onValue('start', value)} isLoading={has('isLoading')} hasClear={has('hasClear')} />
      );
  }
}

/** The JSX for what is on the bench, and which line the last change touched. */
function codeFor(id: ControlId, look: Look, values: Values, last: string | null): {code: string; hit: number[]} {
  const meta = META[id];
  const value = values[meta.key];
  const rows: [string, string][] = [['label', \`label="\${meta.label}"\`]];
  if (id === 'Selector') rows.push(['options', 'options={rooms}']);
  if (id === 'MultiSelector') rows.push(['options', 'options={days}']);
  if (id === 'Typeahead') rows.push(['options', 'searchSource={people}']);
  if (id === 'Tokenizer') rows.push(['options', 'searchSource={topics}']);
  const shown =
    typeof value === 'string'
      ? \`"\${value.length > 34 ? \`\${value.slice(0, 33)}…\` : value}"\`
      : Array.isArray(value)
        ? \`{[\${value.map(entry => (typeof entry === 'string' ? \`'\${entry}'\` : entry.label.toLowerCase())).join(', ')}]}\`
        : value !== null && typeof value === 'object'
          ? \`{\${value.label.split(' ')[0].toLowerCase()}}\`
          : \`{\${String(value)}}\`;
  rows.push(['value', \`value=\${shown}\`]);
  if (meta.sizes.length > 1) rows.push(['size', \`size="\${effectiveSize(id, look.size)}"\`]);
  for (const prop of meta.supports) {
    if (look.props.includes(prop)) rows.push([prop, prop === 'description' ? \`description="\${meta.help}"\` : prop]);
  }
  if (look.status !== 'none') rows.push(['status', \`status={{type: '\${look.status}', message: '\${meta.messages[look.status]}'}}\`]);
  const lines = [\`<\${id}\`, ...rows.map(row => \`  \${row[1]}\`), id === 'RadioList' ? '>' : '/>'];
  if (id === 'RadioList') lines.push('  <RadioListItem value="new" label="New to clay" />', '  …', '</RadioList>');
  const at = rows.findIndex(row => row[0] === last);
  return {code: lines.join('\\n'), hit: at < 0 ? [] : [at + 2]};
}

function effectiveSize(id: ControlId, size: Size): Size {
  const sizes = META[id].sizes;
  return sizes.includes(size) ? size : sizes[sizes.length - 1];
}

// ============= THE BENCH =============

interface Measure {
  x: number;
  y: number;
  w: number;
  h: number;
  frameX: number;
  frameY: number;
  frameW: number;
  radius: string;
  text: string;
  border: string;
}

function readMeasure(stage: HTMLElement, frame: HTMLElement): Measure | null {
  const control = frame.querySelector<HTMLElement>('.fc-control');
  if (!control) return null;
  const a = stage.getBoundingClientRect();
  const b = control.getBoundingClientRect();
  const c = frame.getBoundingClientRect();
  const style = getComputedStyle(control);
  const words = control.querySelector<HTMLElement>('input:not([type=checkbox]):not([type=radio]), textarea, span') ?? control;
  const wordStyle = getComputedStyle(words);
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    x: round(b.left - a.left),
    y: round(b.top - a.top),
    w: round(b.width),
    h: round(b.height),
    frameX: round(c.left - a.left),
    frameY: round(c.top - a.top),
    frameW: round(c.width),
    radius: style.borderTopLeftRadius,
    text: \`\${Math.round(parseFloat(wordStyle.fontSize) * 10) / 10}px\`,
    border: parseFloat(style.borderTopWidth) > 0 ? style.borderTopColor : 'none',
  };
}

function Redlines({m}: {m: Measure}) {
  const left = m.frameX - 26;
  const top = m.frameY - 24;
  const y2 = m.y + m.h;
  const x2 = m.frameX + m.frameW;
  return (
    <svg aria-hidden="true" {...stylex.props(s.redlines)}>
      <g stroke="currentColor" strokeWidth="1" fill="none" shapeRendering="crispEdges">
        <path d={\`M\${left} \${m.y}V\${y2}M\${left - 5} \${m.y}H\${left + 5}M\${left - 5} \${y2}H\${left + 5}\`} />
        <path d={\`M\${left + 8} \${m.y}H\${m.x - 3}M\${left + 8} \${y2}H\${m.x - 3}\`} strokeDasharray="2 3" />
        <path d={\`M\${m.frameX} \${top}H\${x2}M\${m.frameX} \${top - 5}V\${top + 5}M\${x2} \${top - 5}V\${top + 5}\`} />
      </g>
      <text x={left - 9} y={m.y + m.h / 2 + 4} textAnchor="end" {...stylex.props(s.redText)}>
        {Math.round(m.h)}
      </text>
      <text x={m.frameX + m.frameW / 2} y={top - 8} textAnchor="middle" {...stylex.props(s.redText)}>
        {Math.round(m.frameW)}
      </text>
    </svg>
  );
}

// ============= SHEET: EVERY STATE AT EVERY SIZE =============

const SHEET_ROWS: {name: string; status: Status; props: Prop[]}[] = [
  {name: 'Normal', status: 'none', props: []},
  {name: 'Success', status: 'success', props: []},
  {name: 'Warning', status: 'warning', props: []},
  {name: 'Error', status: 'error', props: []},
  {name: 'Disabled', status: 'none', props: ['isDisabled']},
];

function Sheet({id, values, onValue, size}: {id: ControlId; values: Values; onValue: SetValue; size: Size}) {
  const sizes = META[id].sizes;
  return (
    <div {...stylex.props(s.sheet, sizes.length === 3 && s.sheetThree, sizes.length === 2 && s.sheetTwo, sizes.length === 1 && s.sheetOne)}>
      {sizes.length > 1 && (
        <>
          <span {...stylex.props(s.sheetHead)} />
          {sizes.map(name => (
            <span key={name} {...stylex.props(s.sheetHead)}>
              {SIZE_NAMES[name]}
            </span>
          ))}
        </>
      )}
      {SHEET_ROWS.map(row => (
        <SheetRow key={row.name} id={id} row={row} sizes={sizes} active={effectiveSize(id, size)} values={values} onValue={onValue} />
      ))}
    </div>
  );
}

interface SheetRowProps {
  id: ControlId;
  row: (typeof SHEET_ROWS)[number];
  sizes: Size[];
  active: Size;
  values: Values;
  onValue: SetValue;
}

function SheetRow({id, row, sizes, active, values, onValue}: SheetRowProps) {
  return (
    <>
      <span {...stylex.props(s.sheetRow)}>{row.name}</span>
      {sizes.map(size => (
        <div key={size} {...stylex.props(s.sheetCell, size === active && s.sheetCellOn)}>
          <Control id={id} values={values} onValue={onValue} size={size} status={row.status} props={row.props} isLabelHidden />
        </div>
      ))}
    </>
  );
}

// ============= SETTINGS =============

interface SettingsProps {
  id: ControlId;
  look: Look;
  measure: Measure | null;
  onLook: (patch: Partial<Look>, changed: string) => void;
  isInline: boolean;
}

function Settings({id, look, measure, onLook, isInline}: SettingsProps) {
  const meta = META[id];
  const toggle = (prop: Prop, isOn: boolean) => {
    // A field cannot be both required and optional, so one switches the other off.
    const clash: Prop | null = prop === 'isRequired' ? 'isOptional' : prop === 'isOptional' ? 'isRequired' : null;
    const rest = look.props.filter(entry => entry !== prop && !(isOn && entry === clash));
    onLook({props: isOn ? [...rest, prop] : rest}, prop);
  };
  return (
    <aside aria-label="Settings" {...stylex.props(s.settings, isInline && s.settingsInline)}>
      {meta.sizes.length > 1 && (
        <div {...stylex.props(s.setting)}>
          <div {...stylex.props(s.settingLabel)}>Size</div>
          <SegmentedControl label="Size" layout="fill" value={effectiveSize(id, look.size)} onChange={value => onLook({size: value as Size}, 'size')}>
            {meta.sizes.map(size => (
              <SegmentedControlItem key={size} value={size} label={SIZE_LETTERS[size]} aria-label={SIZE_NAMES[size]} />
            ))}
          </SegmentedControl>
        </div>
      )}
      <div {...stylex.props(s.setting)}>
        <Selector
          label="Message"
          value={look.status}
          onChange={value => onLook({status: value as Status}, 'status')}
          width="100%"
          options={[
            {value: 'none', label: 'None'},
            {value: 'success', label: 'Success'},
            {value: 'warning', label: 'Warning'},
            {value: 'error', label: 'Error'},
          ]}
        />
      </div>
      <div {...stylex.props(s.setting)}>
        <Slider label="Width" min={200} max={480} step={8} valueDisplay="text" formatValue={(value: number) => \`\${value}px\`} value={look.width} onChange={(value: number) => onLook({width: value}, 'width')} />
      </div>
      <div {...stylex.props(s.setting, s.switches)}>
        {meta.supports.map(prop => (
          <Switch key={prop} label={PROP_NAMES[prop]} labelPosition="start" labelSpacing="spread" width="100%" size="sm" value={look.props.includes(prop)} onChange={isOn => toggle(prop, isOn)} />
        ))}
      </div>
      {measure && (
        <dl {...stylex.props(s.facts)}>
          <div {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factName)}>Height</dt>
            <dd {...stylex.props(s.factValue, s.factRed)}>{Math.round(measure.h)}px</dd>
          </div>
          {measure.border !== 'none' && (
            <>
              <div {...stylex.props(s.fact)}>
                <dt {...stylex.props(s.factName)}>Text</dt>
                <dd {...stylex.props(s.factValue)}>{measure.text}</dd>
              </div>
              <div {...stylex.props(s.fact)}>
                <dt {...stylex.props(s.factName)}>Corners</dt>
                <dd {...stylex.props(s.factValue)}>{measure.radius}</dd>
              </div>
              <div {...stylex.props(s.fact)}>
                <dt {...stylex.props(s.factName)}>Border</dt>
                <dd {...stylex.props(s.factValue)}>
                  <span {...stylex.props(s.swatch, s.swatchColor(measure.border))} />
                  {look.status === 'none' ? 'emphasized' : look.status}
                </dd>
              </div>
            </>
          )}
        </dl>
      )}
    </aside>
  );
}

// ============= THE WHOLE FORM =============

/** What is wrong with the form right now, by control. */
function problems(values: Values): Partial<Record<ControlId, string>> {
  const found: Partial<Record<ControlId, string>> = {};
  if (!values.title.trim()) found.TextInput = 'Give the class a name.';
  const room = ROOMS.find(entry => entry.value === values.room);
  if (values.room === 'wheel' && values.seats > 8) found.NumberInput = \`The \${room?.label.toLowerCase()} only seats 8.\`;
  if (values.room === 'hand' && values.seats > 14) found.NumberInput = \`The \${room?.label.toLowerCase()} only seats 14.\`;
  if (!values.teacher) found.Typeahead = 'Choose who is teaching.';
  if (values.days.length === 0) found.MultiSelector = 'Choose at least one day.';
  if (!values.start) found.DateInput = 'Choose the first day.';
  if (!values.agree) found.CheckboxInput = 'We need this before you can book.';
  return found;
}

const FORM_ORDER: ControlId[] = ['TextInput', 'Typeahead', 'Selector', 'NumberInput', 'DateInput', 'MultiSelector', 'Slider', 'RadioList', 'TextArea', 'Tokenizer', 'Switch', 'CheckboxInput'];
const FORM_WIDE: ControlId[] = ['TextInput', 'Tokenizer', 'Switch', 'CheckboxInput'];
const FORM_REQUIRED: ControlId[] = ['TextInput', 'Typeahead', 'MultiSelector', 'DateInput'];

interface BookingFormProps {
  values: Values;
  onValue: SetValue;
  size: Size;
  onSize: (size: Size) => void;
}

function BookingForm({values, onValue, size, onSize}: BookingFormProps) {
  const [phase, setPhase] = useState<'editing' | 'checked' | 'booked'>('editing');
  const found = problems(values);
  const count = Object.keys(found).length;
  const change: SetValue = (key, value) => {
    onValue(key, value);
    setPhase(current => (current === 'booked' ? 'editing' : current));
  };
  return (
    <div {...stylex.props(s.formPage)}>
      <form
        {...stylex.props(s.form)}
        noValidate
        onSubmit={event => {
          event.preventDefault();
          setPhase(count === 0 ? 'booked' : 'checked');
        }}>
        <div {...stylex.props(s.wide, s.formSizes)}>
          <Heading level={2} xstyle={s.formTitle}>
            Add a class
          </Heading>
          <SegmentedControl label="Size of every field" value={size} onChange={value => onSize(value as Size)}>
            {ALL_SIZES.map(entry => (
              <SegmentedControlItem key={entry} value={entry} label={SIZE_NAMES[entry]} />
            ))}
          </SegmentedControl>
        </div>
        {FORM_ORDER.map(id => {
          const problem = phase === 'checked' ? found[id] : undefined;
          return (
            <div key={id} {...stylex.props(FORM_WIDE.includes(id) && s.wide)}>
              <Control id={id} values={values} onValue={change} size={size} status={problem ? 'error' : 'none'} message={problem} props={FORM_REQUIRED.includes(id) ? ['isRequired'] : []} />
            </div>
          );
        })}
        <div {...stylex.props(s.wide, s.formEnd)}>
          <Button label="Add class" variant="primary" type="submit" size={size} />
          <span role="status" {...stylex.props(s.formNote, phase === 'checked' && count > 0 && s.formNoteBad)}>
            {phase === 'checked' && count > 0 && (count === 1 ? '1 thing to fix' : \`\${count} things to fix\`)}
            {phase === 'booked' && (
              <span {...stylex.props(s.formNoteGood)}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
                Added. {values.seats} seats are open.
              </span>
            )}
          </span>
        </div>
      </form>
    </div>
  );
}

// ============= PAGE =============

export default function FormControlsGallery() {
  const [view, setView] = useState<'bench' | 'form'>('bench');
  const [id, setId] = useState<ControlId>('TextInput');
  const [values, setValues] = useState<Values>(START);
  const [look, setLook] = useState<Look>(START_LOOK);
  const [last, setLast] = useState<string | null>(null);
  const [measure, setMeasure] = useState<Measure | null>(null);
  const isNarrow = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 819px)');
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const onValue: SetValue = useCallback((key, value) => {
    setValues(current => ({...current, [key]: value}));
    setLast('value');
  }, []);

  const onLook = useCallback((patch: Partial<Look>, changed: string) => {
    setLook(current => ({...current, ...patch}));
    setLast(changed);
  }, []);

  const pick = (next: ControlId) => {
    setId(next);
    setLast(null);
  };

  const remeasure = useCallback(() => {
    if (!stageRef.current || !frameRef.current) return;
    const next = readMeasure(stageRef.current, frameRef.current);
    setMeasure(current => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, []);

  useLayoutEffect(remeasure, [remeasure, id, look, values, view]);

  useEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return;
    const observer = new ResizeObserver(remeasure);
    observer.observe(stage);
    observer.observe(frame);
    // Border colors ease between states, so read them again once they settle.
    frame.addEventListener('transitionend', remeasure);
    return () => {
      observer.disconnect();
      frame.removeEventListener('transitionend', remeasure);
    };
  }, [remeasure, view]);

  const code = useMemo(() => codeFor(id, look, values, last), [id, look, values, last]);
  const meta = META[id];
  const settings = <Settings id={id} look={look} measure={measure} onLook={onLook} isInline={isNarrow} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <Mark />
                <Heading level={1} xstyle={s.titleText}>
                  Form controls
                </Heading>
              </div>
              <div {...stylex.props(s.views)}>
                <SegmentedControl label="View" layout={isPhone ? 'fill' : 'hug'} value={view} onChange={value => setView(value as 'bench' | 'form')}>
                  <SegmentedControlItem value="bench" label="One at a time" />
                  <SegmentedControlItem value="form" label="All in a form" />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.headEnd)}>
                <IconButton
                  label="Start over"
                  tooltip="Start over"
                  variant="ghost"
                  icon={<Icon icon={RotateCcwIcon} size="sm" />}
                  isDisabled={values === START && look === START_LOOK}
                  onClick={() => {
                    setValues(START);
                    setLook(START_LOOK);
                    setLast(null);
                  }}
                />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            {view === 'form' ? (
              <BookingForm values={values} onValue={onValue} size={look.size} onSize={size => onLook({size}, 'size')} />
            ) : (
              <div {...stylex.props(s.frame)}>
                <nav aria-label="Controls" {...stylex.props(s.rail)}>
                  {GROUPS.map(group => (
                    <div key={group.title} {...stylex.props(s.group)}>
                      <div {...stylex.props(s.groupTitle)}>{group.title}</div>
                      {group.ids.map(entry => (
                        <button key={entry} type="button" aria-current={entry === id} onClick={() => pick(entry)} {...stylex.props(s.item, entry === id && s.itemOn)}>
                          <Glyph id={entry} isOn={entry === id} />
                          {entry}
                        </button>
                      ))}
                    </div>
                  ))}
                </nav>

                <div {...stylex.props(s.main)}>
                  <div {...stylex.props(s.jump)}>
                    <Selector
                      label="Control"
                      isLabelHidden
                      size="lg"
                      width="100%"
                      value={id}
                      onChange={value => pick(value as ControlId)}
                      options={IDS.map(entry => ({value: entry, label: entry, description: META[entry].use}))}
                    />
                  </div>
                  <div {...stylex.props(s.intro)}>
                    <Heading level={2} xstyle={s.introName}>
                      {id}
                    </Heading>
                    <p {...stylex.props(s.introUse)}>{meta.use}</p>
                  </div>

                  <div ref={stageRef} {...stylex.props(s.bench)}>
                    <div ref={frameRef} {...stylex.props(s.specimen, s.specimenWidth(look.width))}>
                      <Control key={id} id={id} values={values} onValue={onValue} size={look.size} status={look.status} props={look.props} />
                    </div>
                    {measure && <Redlines m={measure} />}
                  </div>

                  {isNarrow && settings}

                  <section {...stylex.props(s.section)}>
                    <CodeBlock code={code.code} language="tsx" hasCopyButton hasLanguageLabel={false} highlightLines={code.hit} isWrapped width="100%" />
                  </section>

                  <section {...stylex.props(s.section, s.sectionLast)}>
                    <Heading level={3} xstyle={s.sectionTitle}>
                      Every state
                    </Heading>
                    <Sheet id={id} values={values} onValue={onValue} size={look.size} />
                  </section>
                </div>

                {!isNarrow && settings}
              </div>
            )}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};