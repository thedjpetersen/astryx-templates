var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Chat Minimap and Recap — find your way through a long conversation ("Cairn").
 *
 * Frame: recap panel (304px) with milestones | transcript | minimap rail (104px).
 *
 * All three show the same position. The minimap is drawn from the measured
 * transcript, so every paragraph, code block and edit appears at its real
 * place. Dragging its window scrolls the chat, the recap line fills as you pass
 * each milestone, and choosing a milestone moves both.
 *
 * Responsive contract:
 * - >=1180px: recap, transcript and minimap.
 * - 760-1179px: the recap becomes a segmented strip under the header, one
 *   segment per milestone. The minimap stays.
 * - <760px: the strip alone carries position. The minimap is removed because it
 *   would sit under a thumb.
 *
 * Container policy: agent turns are plain text. Fills are kept for your own
 * messages, code, and the open task in the recap.
 *
 * Fixture policy: fixed messages, times and line counts. Milestone positions
 * come from layout, never from hardcoded offsets.
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ArrowUpIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, FileDiffIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Turn {
  id: string;
  who: 'you' | 'agent';
  time: string;
  text: string[];
  code?: string;
  edits?: FileId[];
}

type FileId = 'kit' | 'profile' | 'notify' | 'legacy' | 'snap';
interface ChangedFile {
  path: string;
  add: number;
  del: number;
  turn: string;
  patch: string;
}

const FILES: Record<FileId, ChangedFile> = {
  kit: {path: 'src/forms/useFormKit.ts', add: 112, del: 0, turn: 'm8', patch: '+export function useFormKit<T extends FormShape>(initial: T) {\\n+  const [values, setValues] = useState(initial);\\n+  const dirty = useDirtyKeys(initial, values);\\n+  const validate = useDebounced(runValidators, 300);\\n+  return {values, dirty, field: name => bind(name, values, setValues, validate)};\\n+}'},
  profile: {path: 'src/settings/ProfileForm.tsx', add: 48, del: 31, turn: 'm11', patch: '-  <FieldRow label="Display name" value={name} onChange={setName} />\\n-  <FieldRow label="Pronouns" value={pronouns} onChange={setPronouns} />\\n+  <Field label="Display name" {...form.field(\\'name\\')} />\\n+  <Field label="Pronouns" {...form.field(\\'pronouns\\')} />'},
  notify: {path: 'src/settings/NotificationsForm.tsx', add: 36, del: 24, turn: 'm17', patch: '-  <LegacySelect name="digest" options={DIGESTS} />\\n+  <Selector label="Digest" options={DIGESTS} {...form.field(\\'digest\\')} />'},
  legacy: {path: 'src/settings/legacy/FieldRow.tsx', add: 0, del: 86, turn: 'm19', patch: '-export function FieldRow({label, value, onChange, error}: FieldRowProps) {\\n-  const [draft, setDraft] = useState(value);\\n-  const push = useMemo(() => debounce(onChange, 300), [onChange]);\\n-  …82 more lines'},
  snap: {path: 'src/settings/__snapshots__/ProfileForm.snap', add: 9, del: 14, turn: '', patch: '-  <div class="field-row">\\n+  <div class="field" data-status="idle">'},
};

const TURNS: Turn[] = [
  {id: 'm1', who: 'you', time: '9:12 AM', text: ['The settings page still uses the old FieldRow grid. Can you move Profile and Notifications to the new form kit?']},
  {id: 'm2', who: 'agent', time: '9:12 AM', text: ['Yes. I will start by finding every place FieldRow is used, then read the form kit to see what it already covers.']},
  {id: 'm3', who: 'you', time: '9:14 AM', text: ['One rule: every validation message has to read exactly as it does today. Legal reviewed that copy.']},
  {
    id: 'm4',
    who: 'agent',
    time: '9:15 AM',
    text: ['Understood. I saved all 22 messages to a fixture, and a test will fail if any character changes.', 'FieldRow appears 14 times in ProfileForm and 9 times in NotificationsForm. All but one map directly to Field. The exception is the avatar row, which runs its own delay before it redraws the crop preview.'],
    code: 'ProfileForm.tsx         14 fields   13 direct, 1 custom\\nNotificationsForm.tsx    9 fields    9 direct\\nvalidation messages     22          saved to fixture',
  },
  {
    id: 'm5',
    who: 'agent',
    time: '9:17 AM',
    text: ['Here is the plan. First I pull the delay and the unsaved-changes tracking out of FieldRow into one hook, so both forms share it. Then I move ProfileForm one field at a time and run the message test after each. NotificationsForm goes last because it depends on the same hook.', 'FieldRow stays in place until both forms are done. If anything looks wrong we can stop halfway without breaking the page.'],
  },
  {id: 'm6', who: 'you', time: '9:19 AM', text: ['That works. Keep FieldRow until the end, like you said.']},
  {id: 'm7', who: 'agent', time: '9:20 AM', text: ['Starting with the hook.']},
  {
    id: 'm8',
    who: 'agent',
    time: '9:22 AM',
    text: ['The hook is ready. It tracks which fields changed, runs validation 300 ms after the last keystroke, and hands each field its own props.'],
    code: "const form = useFormKit(profile);\\n\\n<Field label=\\"Display name\\" {...form.field('name')} />\\n<Field label=\\"Pronouns\\" {...form.field('pronouns')} />\\n\\n<SaveBar isVisible={form.dirty.size > 0} onSave={form.save} />",
    edits: ['kit'],
  },
  {id: 'm9', who: 'you', time: '9:24 AM', text: ['Why 300 ms?']},
  {id: 'm10', who: 'agent', time: '9:24 AM', text: ['That is what FieldRow used. Shorter delays showed the email error while people were still typing the domain, so I left it alone.']},
  {
    id: 'm11',
    who: 'agent',
    time: '9:26 AM',
    text: ['ProfileForm is on the form kit. All 14 fields moved and the message test passes with no differences.', 'I checked it with the keyboard too. Focus order is the same as before, and the save bar now announces itself when it appears.'],
    edits: ['profile'],
  },
  {id: 'm12', who: 'you', time: '9:28 AM', text: ['Does the avatar row still wait before it redraws the preview?']},
  {id: 'm13', who: 'agent', time: '9:28 AM', text: ['It does. The wait now comes from the shared hook, so there is one copy of that code where there used to be two.']},
  {id: 'm14', who: 'you', time: '9:30 AM', text: ['Great. Do Notifications next. I am stepping into a meeting.']},
  {
    id: 'm15',
    who: 'agent',
    time: '9:33 AM',
    text: ['Eight of the nine fields moved without changes. The digest menu needs a small adapter, because the old select sent a number and the form kit expects a string.'],
    code: "const digest = {\\n  read: (value: number) => String(value),\\n  write: (value: string) => Number(value),\\n};",
  },
  {
    id: 'm16',
    who: 'agent',
    time: '9:36 AM',
    text: ['I tested the adapter against 40 saved profiles. Every one kept its digest setting, including the six that never chose one.'],
    code: 'daily      19 profiles   unchanged\\nweekly     15 profiles   unchanged\\nnever set   6 profiles   still weekly',
  },
  {id: 'm16b', who: 'agent', time: '9:38 AM', text: ['The menu also looked different on Windows. The old select drew its own arrow, and the form kit draws one too, so there were two. I removed ours. Screenshots for both themes are in the branch.']},
  {
    id: 'm17',
    who: 'agent',
    time: '9:39 AM',
    text: ['NotificationsForm is on the form kit. The message test passes here too, so all 22 messages are unchanged.'],
    edits: ['notify'],
  },
  {
    id: 'm18',
    who: 'agent',
    time: '9:41 AM',
    text: ['Nothing imports FieldRow any more. I searched the app, the tests and the storybook before removing it.', 'The storybook had one page that showed FieldRow by itself. It described a component we no longer have, so I removed that page as well.'],
    code: 'src/          0 imports\\ntest/         0 imports\\n.storybook/   1 page, removed',
  },
  {
    id: 'm19',
    who: 'agent',
    time: '9:42 AM',
    text: ['FieldRow is gone. One thing is left: a snapshot in src/settings still shows the old markup, so that test fails. The new markup is correct. I did not regenerate it because you may want to look first.'],
    code: 'Test Files   1 failed, 63 passed\\n     Tests   1 failed, 418 passed\\n\\n  ProfileForm.snap   1 snapshot is out of date',
    edits: ['legacy'],
  },
];
/** First message that arrived after you left. */
const UNREAD_FROM = 'm15';

interface Milestone {
  id: string;
  title: string;
  note: string;
  time: string;
}
const MILESTONES: Milestone[] = [
  {id: 'm1', title: 'Set the rules', note: 'Validation copy cannot change', time: '9:12'},
  {id: 'm5', title: 'Agreed on a plan', note: 'One shared hook, then each form', time: '9:17'},
  {id: 'm11', title: 'Profile moved', note: '14 fields, no copy changes', time: '9:26'},
  {id: 'm15', title: 'Notifications moved', note: '9 fields, one small adapter', time: '9:33'},
  {id: 'm18', title: 'Old field removed', note: 'One snapshot is out of date', time: '9:41'},
];

const RECAP_OPEN = 'Both settings forms now use the form kit, and every validation message reads the same. One snapshot still shows the old markup.';
const RECAP_DONE = 'Both settings forms now use the form kit, every validation message reads the same, and all 419 tests pass.';

// ============= STYLES =============

const PHONE = '@media (max-width: 759px)';
const NARROW = '@media (max-width: 1179px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Lake blue always means "you are here", in the recap, the strip and the minimap. */
const theme = {
  '--color-accent': 'light-dark(#0B6688, #79CBE8)',
  '--color-text-accent': 'light-dark(#095873, #98D9F0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04222E)',
  '--color-accent-muted': 'light-dark(rgba(11, 102, 136, 0.09), rgba(121, 203, 232, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #101416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A2023)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1F262A)',
  '--color-text-secondary': 'light-dark(#53626A, #A1AEB5)',
  '--n-side': 'light-dark(#F3F6F7, #151A1D)',
  '--n-turn': 'light-dark(#E4EEF2, #20313A)',
  '--n-code': 'light-dark(#F3F6F7, #181E21)',
  '--n-ink': 'light-dark(#A9B6BC, #56646B)',
  '--n-codeink': 'light-dark(#CFD8DC, #333F45)',
  '--n-track': 'light-dark(#D3DDE1, #2F3A40)',
  '--n-add': 'light-dark(#1E7547, #69C693)',
  '--n-del': 'light-dark(#B23A34, #F08F88)',
  '--n-shadow': 'light-dark(rgba(16, 48, 62, 0.13), rgba(0, 0, 0, 0.5))',
} as CSSProperties;

const flash = stylex.keyframes({'0%': {opacity: 1}, '55%': {opacity: 1}, '100%': {opacity: 0}});
const pulse = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.45}, '100%': {opacity: 1}});
const drop = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  block: {display: 'block'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  add: {color: 'var(--n-add)'},
  del: {color: 'var(--n-del)'},

  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInlineStart: {default: 20, [PHONE]: 16}, paddingInlineEnd: {default: 14, [PHONE]: 8}},
  mark: {width: 24, height: 24, flexShrink: 0},

  // ---- recap ----
  recap: {height: '100%', overflowY: 'auto', boxSizing: 'border-box', paddingInline: 20, paddingTop: 22, paddingBottom: 24, backgroundColor: 'var(--n-side)'},
  recapText: {margin: 0, marginTop: 6, fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty'},
  task: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, marginTop: 16, padding: 14, borderRadius: 14, backgroundColor: 'var(--color-background-body)', boxShadow: '0 0 0 1px var(--color-border)'},
  taskDone: {flexDirection: 'row', alignItems: 'center', color: 'var(--n-add)', fontWeight: 600},
  trail: {listStyle: 'none', margin: 0, marginTop: 24, padding: 0},
  stop: {position: 'relative'},
  stopTap: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) auto', columnGap: 12, width: '100%', paddingBlock: 9, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  dot: {position: 'relative', zIndex: 1, width: 14, height: 14, marginTop: 3, boxSizing: 'border-box', borderRadius: 7, backgroundColor: 'var(--n-side)', boxShadow: 'inset 0 0 0 2px var(--n-ink)', transitionProperty: 'background-color, box-shadow', transitionDuration: '200ms'},
  dotPast: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},
  dotOn: {backgroundColor: 'var(--color-accent)', boxShadow: '0 0 0 4px var(--color-accent-muted)'},
  lane: {position: 'absolute', insetInlineStart: 6, top: 26, bottom: -12, width: 2, backgroundColor: 'var(--n-track)', borderRadius: 1, overflow: 'hidden'},
  laneFill: {display: 'block', width: '100%', backgroundColor: 'var(--color-accent)'},
  high: (height: string) => ({height}),
  wide: (width: string) => ({width}),
  share: (grow: number) => ({flexGrow: grow}),

  // ---- strip ----
  strip: {position: 'relative', zIndex: 3, paddingInline: {default: 20, [PHONE]: 16}, paddingBottom: 8, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  segments: {display: 'flex', gap: 3},
  segment: {flexBasis: 0, minWidth: 18, height: 20, display: 'flex', alignItems: 'center'},
  segmentBar: {display: 'block', width: '100%', height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--n-track)'},
  segmentFill: {display: 'block', height: '100%', backgroundColor: 'var(--color-accent)'},
  now: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 32},
  sheet: {position: 'absolute', insetInline: 0, top: '100%', maxHeight: '70dvh', overflowY: 'auto', backgroundColor: 'var(--n-side)', borderEndStartRadius: 20, borderEndEndRadius: 20, boxShadow: '0 16px 32px var(--n-shadow)', animationName: {default: drop, [CALM]: 'none'}, animationDuration: '200ms', animationTimingFunction: EASE},
  sheetBody: {paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 18},
  flip: {transform: 'rotate(180deg)'},

  // ---- transcript ----
  middle: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  stage: {position: 'relative', display: 'flex', flexGrow: 1, minHeight: 0},
  pane: {display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: {default: 'none', [PHONE]: 'auto'}, overscrollBehavior: 'contain'},
  column: {maxWidth: 680, marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 28, display: 'flex', flexDirection: 'column', gap: 20},
  turn: {position: 'relative', scrollMarginTop: 24},
  halo: {position: 'absolute', inset: -10, borderRadius: 16, backgroundColor: 'var(--color-accent-muted)', pointerEvents: 'none', animationName: flash, animationDuration: '1800ms', animationFillMode: 'forwards'},
  you: {alignSelf: 'flex-end', maxWidth: '82%', paddingBlock: 10, paddingInline: 15, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--n-turn)'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '25px', textWrap: 'pretty'},
  proseGap: {marginTop: 12},
  code: {margin: 0, marginTop: 14, paddingBlock: 13, paddingInline: 16, overflowX: 'auto', borderRadius: 12, backgroundColor: 'var(--n-code)', fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', lineHeight: '21px', whiteSpace: 'pre'},
  edit: {display: 'flex', alignItems: 'center', gap: 10, maxWidth: '100%', minHeight: 40, marginTop: 12, paddingInline: 13, borderRadius: 12, boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem'},
  unread: {display: 'flex', alignItems: 'center', gap: 14, color: 'var(--color-text-accent)', fontWeight: 600, fontSize: '0.8125rem', whiteSpace: 'nowrap', scrollMarginTop: 20},
  rule: {flexGrow: 1, height: 1.5, borderRadius: 1, backgroundColor: 'var(--color-accent)', opacity: 0.35},
  thinking: {color: 'var(--color-text-secondary)', animationName: {default: pulse, [CALM]: 'none'}, animationDuration: '1400ms', animationIterationCount: 'infinite'},
  foot: {position: 'relative', flexShrink: 0, width: '100%', maxWidth: 680, marginInline: 'auto', boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 12}, paddingBottom: {default: 18, [PHONE]: 12}},
  box: {display: 'flex', alignItems: 'flex-end', gap: 8, padding: 8, paddingInlineStart: 18, borderRadius: 26, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 18px var(--n-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 18px var(--n-shadow)'}},
  field: {flexGrow: 1, minWidth: 0, height: 24, marginBlock: 5, padding: 0, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1rem', lineHeight: '24px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  latest: {position: 'absolute', bottom: '100%', insetInlineStart: '50%', marginBottom: 12, transform: 'translateX(-50%)'},
  latestTap: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, paddingInline: 14, borderRadius: 'var(--radius-full)', fontWeight: 500, backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border-emphasized), 0 6px 18px var(--n-shadow)', whiteSpace: 'nowrap'},

  // ---- minimap ----
  rail: {position: 'relative', flexShrink: 0, width: 104, marginBlock: 16, marginInlineEnd: 16, cursor: 'pointer', touchAction: 'none', outline: FOCUS, outlineOffset: 4, borderRadius: 8},
  mini: {position: 'absolute', borderRadius: 1.5},
  miniText: {backgroundImage: 'repeating-linear-gradient(to bottom, var(--n-ink) 0 2px, transparent 2px 4.5px)'},
  miniCode: {backgroundColor: 'var(--n-codeink)', borderRadius: 3},
  miniYou: {backgroundColor: 'var(--color-accent)', borderRadius: 3},
  miniEdit: {backgroundColor: 'var(--n-add)', borderRadius: 3, opacity: 0.75},
  box4: (top: number, left: string, width: string, height: number) => ({top, insetInlineStart: left, width, height}),
  lens: {position: 'absolute', insetInline: -6, borderRadius: 8, boxSizing: 'border-box', backgroundColor: 'var(--color-accent-muted)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)', cursor: 'grab'},
  lensOn: {cursor: 'grabbing'},
  span: (top: number, height: number) => ({top, height}),
  fresh: {position: 'absolute', insetInline: -6, height: 1.5, backgroundColor: 'var(--color-accent)'},
  tip: {position: 'absolute', insetInlineEnd: '100%', marginInlineEnd: 18, width: 260, padding: 12, borderRadius: 12, pointerEvents: 'none', transform: 'translateY(-50%)', backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border-emphasized), 0 8px 24px var(--n-shadow)', zIndex: 2},
  tipText: {display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden'},
  from: (top: number) => ({top}),

  // ---- files ----
  files: {paddingInline: {default: 24, [PHONE]: 16}, paddingTop: 16, paddingBottom: 20},
  filesHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginInlineEnd: -8, marginBottom: 6},
  file: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  fileTap: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, width: '100%', minHeight: 48},
  chevron: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOn: {transform: 'rotate(90deg)'},
  patch: {margin: 0, padding: 12, overflowX: 'auto', borderRadius: 10, backgroundColor: 'var(--n-code)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '20px', whiteSpace: 'pre'},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function CairnMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)} style={{fill: 'var(--color-accent)'}}>
      <ellipse cx="12" cy="19" rx="9.5" ry="3.6" />
      <ellipse cx="11.2" cy="11.9" rx="6.6" ry="2.9" opacity="0.72" />
      <ellipse cx="12.4" cy="5.9" rx="4" ry="2.4" opacity="0.46" />
    </svg>
  );
}

function Delta({add, del}: {add: number; del: number}) {
  return (
    <span {...stylex.props(s.num)}>
      {add > 0 && <span {...stylex.props(s.add)}>+{add}</span>} {del > 0 && <span {...stylex.props(s.del)}>−{del}</span>}
    </span>
  );
}

interface Block {
  turn: string;
  kind: 'text' | 'code' | 'you' | 'edit';
  top: number;
  height: number;
  left: number;
  width: number;
}
interface Plan {
  blocks: Block[];
  tops: Record<string, number>;
  total: number;
  view: number;
}
const EMPTY: Plan = {blocks: [], tops: {}, total: 1, view: 1};

/** Reads the real position of every block in the transcript, for the minimap and the milestones. */
function readPlan(root: HTMLElement): Plan {
  const column = root.querySelector('[data-column]')?.getBoundingClientRect();
  if (!column) return EMPTY;
  const origin = root.getBoundingClientRect().top - root.scrollTop;
  const blocks = [...root.querySelectorAll<HTMLElement>('[data-mini]')].map(node => {
    const box = node.getBoundingClientRect();
    return {turn: node.dataset.of ?? '', kind: node.dataset.mini as Block['kind'], top: box.top - origin, height: box.height, left: (box.left - column.left) / column.width, width: box.width / column.width};
  });
  const tops = Object.fromEntries([...root.querySelectorAll<HTMLElement>('[data-turn]')].map(node => [node.dataset.turn ?? '', node.getBoundingClientRect().top - origin]));
  return {blocks, tops, total: root.scrollHeight, view: root.clientHeight};
}

function Minimap({plan, at, turns, onScroll}: {plan: Plan; at: number; turns: Turn[]; onScroll: (top: number) => void}) {
  const rail = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [hover, setHover] = useState<{y: number; turn: string} | null>(null);
  const [grab, setGrab] = useState<number | null>(null);

  useLayoutEffect(() => {
    const node = rail.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setHeight(node.clientHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = Math.min(0.24, height / plan.total);
  const lens = plan.view * scale;
  const yOf = (event: PointerEvent) => event.clientY - (rail.current?.getBoundingClientRect().top ?? 0);
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    const y = yOf(event);
    const start = at * scale;
    // Grab the window where it was touched. Anywhere else centers it there.
    const offset = y >= start && y <= start + lens ? y - start : lens / 2;
    event.currentTarget.setPointerCapture(event.pointerId);
    setGrab(offset);
    setHover(null);
    onScroll((y - offset) / scale);
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const y = yOf(event);
    if (grab !== null) {
      onScroll((y - grab) / scale);
      return;
    }
    const doc = y / scale;
    const under = [...plan.blocks].reverse().find(block => block.top <= doc + 6);
    setHover(under && doc < plan.total ? {y, turn: under.turn} : null);
  };
  const onKey = (event: KeyboardEvent) => {
    const step = {ArrowDown: 80, ArrowUp: -80, PageDown: plan.view * 0.9, PageUp: -plan.view * 0.9, End: plan.total, Home: -plan.total}[event.key];
    if (step === undefined) return;
    event.preventDefault();
    onScroll(at + step);
  };
  const preview = hover && turns.find(turn => turn.id === hover.turn);
  return (
    <div
      ref={rail}
      role="scrollbar"
      aria-label="Conversation map"
      aria-controls="transcript"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((at / Math.max(1, plan.total - plan.view)) * 100)}
      tabIndex={0}
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => setGrab(null)}
      onPointerLeave={() => setHover(null)}
      {...stylex.props(s.rail)}>
      {plan.blocks.map((block, i) => (
        <span key={i} {...stylex.props(s.mini, block.kind === 'text' ? s.miniText : block.kind === 'code' ? s.miniCode : block.kind === 'you' ? s.miniYou : s.miniEdit, s.box4(block.top * scale, \`\${block.left * 100}%\`, \`\${block.width * 100}%\`, Math.max(2, block.height * scale)))} />
      ))}
      {plan.tops[UNREAD_FROM] !== undefined && <span {...stylex.props(s.fresh, s.from((plan.tops[UNREAD_FROM] - 28) * scale))} />}
      <span {...stylex.props(s.lens, grab !== null && s.lensOn, s.span(at * scale, lens))} />
      {preview && hover && (
        <span {...stylex.props(s.tip, s.from(Math.min(Math.max(hover.y, 40), height - 40)))}>
          <span {...stylex.props(s.small)}>
            {preview.who === 'you' ? 'You' : 'Cairn'}, {preview.time}
          </span>
          <span {...stylex.props(s.tipText)}>{preview.text[0]}</span>
        </span>
      )}
    </div>
  );
}

function FilesDialog({isOpen, onOpenChange, files, open, onOpen, onShow}: {isOpen: boolean; onOpenChange: (isOpen: boolean) => void; files: FileId[]; open: FileId | null; onOpen: (id: FileId | null) => void; onShow: (turn: string) => void}) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={600} padding={0} purpose="info" aria-label="Files changed">
      <div {...stylex.props(s.files)}>
        <div {...stylex.props(s.filesHead)}>
          <Heading level={3} accessibilityLevel={2}>
            {files.length} files changed
          </Heading>
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onOpenChange(false)} />
        </div>
        {files.map(id => {
          const file = FILES[id];
          const isOn = open === id;
          return (
            <div key={id} {...stylex.props(s.file)}>
              <Tap xstyle={s.fileTap} aria-expanded={isOn} onClick={() => onOpen(isOn ? null : id)}>
                <span {...stylex.props(s.chevron, isOn && s.chevronOn)}>
                  <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                </span>
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.strong)}>{file.path.split('/').pop()}</span>
                  <span {...stylex.props(s.block, s.truncate, s.small)}>{file.path.split('/').slice(0, -1).join('/')}</span>
                </span>
                <Delta add={file.add} del={file.del} />
              </Tap>
              {isOn && (
                <div style={{paddingBottom: 14}}>
                  <pre {...stylex.props(s.patch)}>
                    {file.patch.split('\\n').map((line, i) => (
                      <span key={i} {...stylex.props(s.block, line.startsWith('+') ? s.add : s.del)}>
                        {line}
                      </span>
                    ))}
                  </pre>
                  {file.turn && (
                    <div style={{marginTop: 10}}>
                      <Button label="Show in chat" size="sm" onClick={() => onShow(file.turn)} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

export default function AiChatMinimapRecap() {
  const isWide = useMediaQuery('(min-width: 1180px)');
  const hasMap = useMediaQuery('(min-width: 760px)');
  const [turns, setTurns] = useState(TURNS);
  const [milestones, setMilestones] = useState(MILESTONES);
  const [files, setFiles] = useState<FileId[]>(['kit', 'profile', 'notify', 'legacy']);
  const [task, setTask] = useState<'open' | 'busy' | 'done'>('open');
  const [plan, setPlan] = useState<Plan>(EMPTY);
  const [at, setAt] = useState(0);
  const [lit, setLit] = useState<{id: string; n: number} | null>(null);
  const [isRecapOpen, setRecapOpen] = useState(false);
  const [isFilesOpen, setFilesOpen] = useState(false);
  const [openFile, setOpenFile] = useState<FileId | null>('profile');
  const [draft, setDraft] = useState('');
  const [isThinking, setThinking] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(20);

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));

  const remeasure = useCallback(() => {
    if (scroller.current) {
      setPlan(readPlan(scroller.current));
      setAt(scroller.current.scrollTop);
    }
  }, []);
  useLayoutEffect(() => {
    const root = scroller.current;
    const column = root?.querySelector('[data-column]');
    if (!root || !column) return;
    // Open where you left off, at the first message you have not seen.
    root.querySelector('[data-unread]')?.scrollIntoView({block: 'start'});
    remeasure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(root);
    observer.observe(column);
    return () => observer.disconnect();
  }, [remeasure]);
  useEffect(() => {
    if (turns.length > TURNS.length || isThinking) {
      scroller.current?.scrollTo({top: scroller.current.scrollHeight, behavior: 'smooth'});
    }
  }, [turns.length, isThinking]);

  const end = Math.max(1, plan.total - plan.view);
  // The reading line moves from the top of the view to its bottom as you near the end.
  const line = at + plan.view * Math.min(1, Math.max(0.12, (at / end) ** 6));
  const stops = milestones.map((milestone, i) => {
    const start = plan.tops[milestone.id] ?? 0;
    const stop = i === milestones.length - 1 ? plan.total : (plan.tops[milestones[i + 1].id] ?? plan.total);
    return {...milestone, size: Math.max(1, stop - start), done: Math.min(1, Math.max(0, (line - start) / Math.max(1, stop - start)))};
  });
  const now = Math.max(0, stops.reduce((last, stop, i) => (stop.done > 0 ? i : last), 0));

  const jump = (id: string) => {
    setRecapOpen(false);
    setFilesOpen(false);
    setLit(previous => ({id, n: (previous?.n ?? 0) + 1}));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => scroller.current?.querySelector(\`[data-turn="\${id}"]\`)?.scrollIntoView({block: 'start', behavior: calm ? 'auto' : 'smooth'}), 0);
  };
  const add = (turn: Omit<Turn, 'id'>) => {
    const id = \`m\${nextId.current++}\`;
    setTurns(list => [...list, {...turn, id}]);
    return id;
  };
  const send = (text: string) => {
    if (text.trim() === '' || isThinking) return;
    setDraft('');
    add({who: 'you', time: '9:58 AM', text: [text.trim()]});
    setThinking(true);
    later(() => {
      setThinking(false);
      add({who: 'agent', time: '9:58 AM', text: ['Both forms are on the form kit and the validation copy is unchanged. The changes are ready for review whenever you are.']});
    }, 1300);
  };
  const regenerate = () => {
    setTask('busy');
    setRecapOpen(false);
    add({who: 'you', time: '9:58 AM', text: ['The new markup looks right. Go ahead and regenerate the snapshot.']});
    setThinking(true);
    later(() => {
      setThinking(false);
      setTask('done');
      setFiles(list => [...list, 'snap']);
      const id = add({who: 'agent', time: '9:59 AM', text: ['Done. The snapshot matches the new markup and all 419 tests pass.'], edits: ['snap']});
      setMilestones(list => [...list, {id, title: 'Snapshot updated', note: 'All 419 tests pass', time: '9:59'}]);
    }, 1500);
  };

  const openFiles = (id: FileId | null) => {
    setOpenFile(id);
    setFilesOpen(true);
  };

  const recapBody: ReactNode = (
    <>
      <Heading level={4} accessibilityLevel={2}>
        Recap
      </Heading>
      <p {...stylex.props(s.recapText)} role="status">
        {task === 'done' ? RECAP_DONE : RECAP_OPEN}
      </p>
      {task === 'done' ? (
        <div {...stylex.props(s.task, s.taskDone)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
          Ready for review
        </div>
      ) : (
        <div {...stylex.props(s.task)}>
          <span>Regenerate the ProfileForm snapshot?</span>
          <Button label={task === 'busy' ? 'Regenerating' : 'Regenerate'} variant="primary" size="sm" isLoading={task === 'busy'} onClick={regenerate} />
        </div>
      )}
      <ol {...stylex.props(s.trail)}>
        {stops.map((stop, i) => (
          <li key={stop.id} {...stylex.props(s.stop)}>
            {i < stops.length - 1 && (
              <span {...stylex.props(s.lane)}>
                <span {...stylex.props(s.laneFill, s.high(\`\${stop.done * 100}%\`))} />
              </span>
            )}
            <Tap xstyle={s.stopTap} aria-current={i === now ? 'step' : undefined} onClick={() => jump(stop.id)}>
              <span {...stylex.props(s.dot, i < now && s.dotPast, i === now && s.dotOn)} />
              <span>
                <span {...stylex.props(s.block, i === now && s.strong)}>{stop.title}</span>
                <span {...stylex.props(s.block, s.small)}>{stop.note}</span>
              </span>
              <span {...stylex.props(s.small)} style={{lineHeight: '20px'}}>
                {stop.time}
              </span>
            </Tap>
          </li>
        ))}
      </ol>
    </>
  );

  const totals = files.reduce((sum, id) => ({add: sum.add + FILES[id].add, del: sum.del + FILES[id].del}), {add: 0, del: 0});

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={isWide}>
            <div {...stylex.props(s.bar)}>
              <CairnMark />
              <span {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Settings form kit
                </Heading>
              </span>
              <Button label={\`\${files.length} files changed\`} variant="ghost" icon={<Icon icon={FileDiffIcon} size="sm" color="inherit" />} onClick={() => openFiles(files[0])}>
                <span style={{display: 'inline-flex', gap: 8}}>
                  {files.length} files
                  {hasMap && <Delta add={totals.add} del={totals.del} />}
                </span>
              </Button>
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel width={304} padding={0} hasDivider isScrollable={false} label="Recap">
              <div {...stylex.props(s.recap)}>{recapBody}</div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.middle)}>
              {!isWide && (
                <nav aria-label="Milestones" {...stylex.props(s.strip)}>
                  <div {...stylex.props(s.segments)}>
                    {stops.map(stop => (
                      <Tap key={stop.id} xstyle={[s.segment, s.share(stop.size)]} aria-label={\`Go to \${stop.title}\`} title={stop.title} onClick={() => jump(stop.id)}>
                        <span {...stylex.props(s.segmentBar)}>
                          <span {...stylex.props(s.segmentFill, s.wide(\`\${stop.done * 100}%\`))} />
                        </span>
                      </Tap>
                    ))}
                  </div>
                  <Tap xstyle={s.now} aria-expanded={isRecapOpen} onClick={() => setRecapOpen(!isRecapOpen)}>
                    <span {...stylex.props(s.grow, s.truncate)}>
                      <span {...stylex.props(s.strong)}>{stops[now]?.title}</span>
                      <span {...stylex.props(s.quiet)}>
                        &ensp;{now + 1} of {stops.length}
                      </span>
                    </span>
                    <span {...stylex.props(s.quiet)}>Recap</span>
                    <span {...stylex.props(isRecapOpen && s.flip)} style={{display: 'grid'}}>
                      <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
                    </span>
                  </Tap>
                  {isRecapOpen && (
                    <div {...stylex.props(s.sheet)}>
                      <div {...stylex.props(s.sheetBody)}>{recapBody}</div>
                    </div>
                  )}
                </nav>
              )}
              <div {...stylex.props(s.stage)}>
                <div {...stylex.props(s.pane)}>
                  <div ref={scroller} id="transcript" role="log" aria-label="Conversation" tabIndex={0} onScroll={event => setAt(event.currentTarget.scrollTop)} {...stylex.props(s.scroll)}>
                    <div data-column {...stylex.props(s.column)}>
                      {turns.map(turn => [
                        turn.id === UNREAD_FROM && (
                          <div key="unread" data-unread {...stylex.props(s.unread)}>
                            <span {...stylex.props(s.rule)} />
                            While you were away
                            <span {...stylex.props(s.rule)} />
                          </div>
                        ),
                        <article key={turn.id} data-turn={turn.id} aria-label={\`\${turn.who === 'you' ? 'You' : 'Cairn'}, \${turn.time}\`} {...stylex.props(s.turn, turn.who === 'you' && s.you)} {...(turn.who === 'you' ? {'data-mini': 'you', 'data-of': turn.id} : {})}>
                          {lit?.id === turn.id && <span key={lit.n} {...stylex.props(s.halo)} />}
                          {turn.text.map((paragraph, i) => (
                            <p key={i} data-mini={turn.who === 'agent' ? 'text' : undefined} data-of={turn.id} {...stylex.props(s.prose, i > 0 && s.proseGap)}>
                              {paragraph}
                            </p>
                          ))}
                          {turn.code && (
                            <pre tabIndex={0} data-mini="code" data-of={turn.id} {...stylex.props(s.code)}>
                              {turn.code}
                            </pre>
                          )}
                          {turn.edits?.map(id => (
                            <Tap key={id} xstyle={s.edit} data-mini="edit" data-of={turn.id} onClick={() => openFiles(id)}>
                              <Icon icon={FileDiffIcon} size="sm" color="secondary" />
                              <span {...stylex.props(s.mono, s.truncate)}>{FILES[id].path.split('/').pop()}</span>
                              <Delta add={FILES[id].add} del={FILES[id].del} />
                            </Tap>
                          ))}
                        </article>,
                      ])}
                      {isThinking && (
                        <div {...stylex.props(s.thinking)} role="status">
                          Working
                        </div>
                      )}
                    </div>
                  </div>
                  <div {...stylex.props(s.foot)}>
                    {end - at > 240 && plan.total > 1 && (
                      <span {...stylex.props(s.latest)}>
                        <Tap xstyle={s.latestTap} onClick={() => scroller.current?.scrollTo({top: scroller.current.scrollHeight, behavior: 'smooth'})}>
                          Latest
                          <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
                        </Tap>
                      </span>
                    )}
                    <div {...stylex.props(s.box)}>
                      <textarea
                        rows={1}
                        aria-label="Message"
                        placeholder="Reply"
                        value={draft}
                        onChange={event => setDraft(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            send(draft);
                          }
                        }}
                        {...stylex.props(s.field)}
                      />
                      <IconButton label="Send" variant="primary" isDisabled={draft.trim() === '' || isThinking} icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} onClick={() => send(draft)} />
                    </div>
                  </div>
                </div>
                {hasMap && <Minimap plan={plan} at={at} turns={turns} onScroll={top => scroller.current?.scrollTo({top, behavior: 'instant'})} />}
              </div>
            </div>
          </LayoutContent>
        }
      />
      <FilesDialog isOpen={isFilesOpen} onOpenChange={setFilesOpen} files={files} open={openFile} onOpen={setOpenFile} onShow={jump} />
    </div>
  );
}
`;export{e as default};