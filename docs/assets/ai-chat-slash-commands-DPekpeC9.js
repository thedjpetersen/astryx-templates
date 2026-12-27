var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Write slash commands and try them in the same place ("Kestrel").
 *
 * Frame: catalog (340px) | the command's prompt and blanks (fluid) | a live chat
 * to try it in (440px). A command is a prompt with blanks. Every {{blank}} in
 * the prompt becomes a slot in the composer, and the chat shows the exact text
 * that will be sent.
 *
 * Interaction contract:
 *   typing /        opens the menu; more letters narrow it
 *   enter or tab    takes the highlighted row and moves to the next blank
 *   backspace       in an empty blank steps back, then returns to plain text
 *   escape          closes the menu, then clears the command
 *   edit the prompt and the blanks, the composer and the preview all follow
 *   a name that is already taken is flagged and leaves the menu
 *
 * Responsive contract:
 * - >=1200px: three columns.
 * - >=760px: catalog beside one pane that switches between Edit and Try.
 * - <760px: one pane at a time. The catalog opens a command, and Try is a tab.
 *
 * Container policy: columns split by hairlines, rows for lists. The composer is
 * the only raised surface.
 *
 * Fixture policy: fixed commands, branches, releases and replies.
 */

import {useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowUpIcon, CopyIcon, PlusIcon, SearchIcon, Trash2Icon, TriangleAlertIcon, XIcon} from 'lucide-react';

// ============= COMMANDS =============

type Source = 'text' | 'branch' | 'file' | 'release' | 'choice';
type Group = 'yours' | 'code' | 'chat';

interface Blank {
  source: Source;
  choices?: string;
  /** Used when the blank is left empty. */
  fallback: string;
}
interface Command {
  id: string;
  name: string;
  note: string;
  group: Group;
  prompt: string;
  blanks: Record<string, Blank>;
  isOn: boolean;
  uses: number;
  reply: string;
}

const GROUPS: {id: Group; name: string}[] = [
  {id: 'yours', name: 'Yours'},
  {id: 'code', name: 'Code'},
  {id: 'chat', name: 'This chat'},
];

const SOURCES: {value: Source; label: string}[] = [
  {value: 'text', label: 'Anything'},
  {value: 'choice', label: 'A list you write'},
  {value: 'branch', label: 'Branches'},
  {value: 'file', label: 'Files'},
  {value: 'release', label: 'Releases'},
];

const SUPPLY: Record<'branch' | 'file' | 'release', {value: string; note: string}[]> = {
  branch: [
    {value: 'fix/retry-key', note: '20 minutes ago'},
    {value: 'feat/offline-lists', note: '2 hours ago'},
    {value: 'chore/remove-old-cart', note: 'Yesterday'},
    {value: 'main', note: '4 minutes ago'},
  ],
  file: [
    {value: 'src/orders/retry.ts', note: 'Open now'},
    {value: 'src/orders/totals.ts', note: 'Edited today'},
    {value: 'src/lists/sync-queue.ts', note: 'Edited today'},
    {value: 'src/payments/client.ts', note: 'Tuesday'},
  ],
  release: [
    {value: '6.0', note: '9 July'},
    {value: '5.9', note: '18 June'},
    {value: '5.8', note: '28 May'},
    {value: '5.7', note: '7 May'},
  ],
};

const COMMANDS: Command[] = [
  {
    id: 'release-notes',
    name: 'release-notes',
    note: 'Notes for one kind of reader',
    group: 'yours',
    prompt: 'Write release notes for everything merged since {{since}}. The reader is {{audience}}.\\n\\nList at most five changes. Start each one with what the reader can do now. Leave out anything they cannot see or use.',
    blanks: {since: {source: 'release', fallback: 'the last release'}, audience: {source: 'choice', choices: 'a shopper, the support team, an engineer, a store owner', fallback: 'a shopper'}},
    isOn: true,
    uses: 41,
    reply: 'Here are the notes, four changes in 62 words. I left out 31 merged changes that this reader would not notice.',
  },
  {
    id: 'refund-reply',
    name: 'refund-reply',
    note: 'Answer someone who wants money back',
    group: 'yours',
    prompt: 'Write a reply to the customer who asked for a refund on order {{order}}. Keep it {{tone}}.\\n\\nSay whether they get the money back in the first sentence, then when it arrives. Do not apologize more than once.',
    blanks: {order: {source: 'text', fallback: 'the order they mention'}, tone: {source: 'choice', choices: 'warm, brief, formal', fallback: 'warm'}},
    isOn: true,
    uses: 118,
    reply: 'Drafted. It confirms the refund first and gives the date. It is 54 words.',
  },
  {
    id: 'standup',
    name: 'standup',
    note: 'Yesterday, today and anything stuck',
    group: 'yours',
    prompt: 'Look at what I committed, reviewed and discussed since yesterday morning. Write my standup in three short lines: done, doing, stuck. If nothing is stuck, leave that line out.',
    blanks: {},
    isOn: true,
    uses: 63,
    reply: 'Done: retry fix is in review. Doing: offline lists, the sync queue. Nothing is stuck.',
  },
  {
    id: 'translate',
    name: 'translate',
    note: 'Turn app text into another language',
    group: 'yours',
    prompt: 'Translate the text in {{file}} into {{language}}. Keep each line about as long as the original so it still fits. List any line you had to change the meaning of.',
    blanks: {file: {source: 'file', fallback: 'the open file'}, language: {source: 'choice', choices: 'Japanese, German, Brazilian Portuguese, Arabic', fallback: 'Japanese'}},
    isOn: false,
    uses: 7,
    reply: 'Translated 48 lines. Two are longer than the original, and I marked them.',
  },
  {
    id: 'review',
    name: 'review',
    note: 'Find problems in a branch',
    group: 'code',
    prompt: 'Review the changes on {{branch}} against main. Look for {{focus}} first.\\n\\nFor each problem give the file and line, what goes wrong, and a fix. Skip style. If you find nothing, say so in one line.',
    blanks: {branch: {source: 'branch', fallback: 'the current branch'}, focus: {source: 'choice', choices: 'bugs, security, missing tests, slow code', fallback: 'bugs'}},
    isOn: true,
    uses: 204,
    reply: 'One problem. retry.ts line 22 makes a new key for each attempt, so a shopper can be charged twice. Use the order’s own key.',
  },
  {
    id: 'test',
    name: 'test',
    note: 'Write tests for a file',
    group: 'code',
    prompt: 'Write tests for {{file}}. Cover what a user would notice if it broke. Run them, and show me any that fail.',
    blanks: {file: {source: 'file', fallback: 'the open file'}},
    isOn: true,
    uses: 96,
    reply: 'Added 7 tests and all of them pass. The one worth reading covers a network drop halfway through a charge.',
  },
  {
    id: 'explain',
    name: 'explain',
    note: 'What a file does and why',
    group: 'code',
    prompt: 'Explain {{file}} to someone who has never seen this project. Start with what it is for. Then point out the one part that is easy to get wrong.',
    blanks: {file: {source: 'file', fallback: 'the open file'}},
    isOn: true,
    uses: 52,
    reply: 'This file charges a card and tries again if the network drops. The easy mistake is the key, because it has to stay the same every time.',
  },
  {
    id: 'compact',
    name: 'compact',
    note: 'Shorten the history of this chat',
    group: 'chat',
    prompt: 'Replace the older messages in this chat with a summary. Always keep {{keep}}.',
    blanks: {keep: {source: 'text', fallback: 'decisions and file names'}},
    isOn: true,
    uses: 88,
    reply: 'The older messages are now a summary. This chat went from 84K tokens to 19K.',
  },
  {
    id: 'plan',
    name: 'plan',
    note: 'Agree on the steps before any work',
    group: 'chat',
    prompt: 'Do not change any files yet. Write the steps you would take to {{goal}}, with the riskiest one first, and wait for my yes.',
    blanks: {goal: {source: 'text', fallback: 'do what I asked last'}},
    isOn: true,
    uses: 71,
    reply: 'Four steps. The risky one is first, because it changes how orders are saved. Shall I start?',
  },
];

const READ = /\\{\\{\\s*([\\w-]+)\\s*\\}\\}/g;
const blanksIn = (prompt: string) => [...new Set([...prompt.matchAll(READ)].map(match => match[1]))];
const blankOf = (command: Command, name: string): Blank => command.blanks[name] ?? {source: 'text', fallback: ''};
const listOf = (text: string) =>
  text
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

function optionsFor(blank: Blank) {
  if (blank.source === 'text') return [];
  return blank.source === 'choice' ? listOf(blank.choices ?? '').map(value => ({value, note: ''})) : SUPPLY[blank.source];
}

/** Splits a prompt into plain text and blanks. */
function parts(prompt: string) {
  return prompt.split(/(\\{\\{\\s*[\\w-]+\\s*\\}\\})/).map(text => ({text, name: /^\\{\\{\\s*([\\w-]+)\\s*\\}\\}$/.exec(text)?.[1]}));
}
const fill = (command: Command, values: Record<string, string>, extra: string) => {
  const body = command.prompt.replace(READ, (_, name: string) => values[name] || blankOf(command, name).fallback || name);
  return extra.trim() ? \`\${body}\\n\\n\${extra.trim()}\` : body;
};

// ============= STYLES =============

const MID = '@media (max-width: 1199px)';
const PHONE = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/** Raspberry marks the parts you fill in, everywhere they appear. */
const theme = {
  '--color-accent': 'light-dark(#B0184F, #FF9DBB)',
  '--color-text-accent': 'light-dark(#A01447, #FFB3CA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #47051E)',
  '--color-accent-muted': 'light-dark(rgba(176, 24, 79, 0.09), rgba(255, 157, 187, 0.15))',
  '--color-background-body': 'light-dark(#FFFFFF, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1B1F)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D1B1F)',
  '--color-background-popover': 'light-dark(#FFFFFF, #29262B)',
  '--color-text-secondary': 'light-dark(#625C63, #ADA6AF)',
  '--color-icon-secondary': 'light-dark(#625C63, #ADA6AF)',
  '--color-border-emphasized': 'light-dark(#DBD3D9, #464049)',
  '--k-wash': 'light-dark(#F7F5F6, #19171B)',
  '--k-turn': 'light-dark(#EDE9EC, #2A272D)',
  '--k-warn': 'light-dark(#8A5200, #F2BE6B)',
  '--k-shadow': 'light-dark(rgba(50, 20, 34, 0.08), rgba(0, 0, 0, 0.45))',
} as CSSProperties;

const land = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  slash: {color: 'var(--color-text-accent)', fontWeight: 600},

  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 60, flexShrink: 0, paddingInlineStart: {default: 20, [PHONE]: 14}, paddingInlineEnd: {default: 16, [PHONE]: 10}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  mark: {width: 26, height: 26, flexShrink: 0},
  panes: {display: 'flex', flexGrow: 1, minHeight: 0},

  // ---- catalog ----
  catalog: {display: 'flex', flexDirection: 'column', width: {default: 340, [PHONE]: '100%'}, flexShrink: 0, borderInlineEndWidth: {default: 1, [PHONE]: 0}, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)', backgroundColor: 'var(--k-wash)'},
  search: {padding: 12, paddingBottom: 4},
  list: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8, paddingBottom: 16},
  groupName: {margin: 0, paddingInline: 12, paddingTop: 14, paddingBottom: 4, fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  row: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', width: '100%', boxSizing: 'border-box', minHeight: 54, paddingInline: 12, paddingBlock: 7, borderRadius: 12, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowOn: {backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-surface)'}, boxShadow: '0 0 0 1px var(--color-border-emphasized)'},
  rowName: {fontSize: '0.9375rem', fontWeight: 600},
  off: {color: 'var(--color-text-secondary)', fontWeight: 500},
  warn: {color: 'var(--k-warn)'},

  // ---- editor ----
  pane: {flexGrow: 1, minWidth: 0, overflowY: 'auto', boxSizing: 'border-box'},
  editor: {maxWidth: 680, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 28, [PHONE]: 16}, paddingBottom: 40, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 24},
  editorHead: {display: 'flex', alignItems: 'center', gap: 10},
  title: {margin: 0, fontSize: '1.5rem', lineHeight: '32px', fontWeight: 650, letterSpacing: '-0.015em', overflowWrap: 'anywhere'},
  fields: {display: 'grid', gridTemplateColumns: {default: '200px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 16},
  label: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 6},
  prompt: {position: 'relative', borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'inset 0 0 0 1px var(--color-border-emphasized)', ':focus-within': 'inset 0 0 0 2px var(--color-accent)'}, fontSize: '0.9375rem', lineHeight: '26px', letterSpacing: 'normal'},
  promptFixed: {backgroundColor: 'var(--k-wash)', boxShadow: 'none'},
  mirror: {paddingInline: 16, paddingBlock: 12, minHeight: 104, whiteSpace: 'pre-wrap', overflowWrap: 'break-word'},
  area: {position: 'absolute', inset: 0, width: '100%', height: '100%', boxSizing: 'border-box', paddingInline: 16, paddingBlock: 12, margin: 0, borderWidth: 0, outline: 'none', resize: 'none', overflow: 'hidden', backgroundColor: 'transparent', color: 'transparent', caretColor: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', letterSpacing: 'inherit', whiteSpace: 'pre-wrap', overflowWrap: 'break-word'},
  blank: {color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)', borderRadius: 5, boxShadow: '0 0 0 1.5px var(--color-accent-muted)'},
  blankRow: {display: 'grid', gridTemplateColumns: {default: '112px minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr) minmax(0, 1fr)'}, columnGap: 12, rowGap: 8, alignItems: 'center', paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  blankHeads: {borderTopWidth: 0, paddingBlock: 0, paddingBottom: 6, display: {default: 'grid', [PHONE]: 'none'}},
  blankName: {justifySelf: 'start', maxWidth: '100%', paddingInline: 6, boxSizing: 'border-box', fontWeight: 600, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  choices: {gridColumn: {default: '2 / -1', [PHONE]: '1 / -1'}},
  tips: {display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},

  // ---- try it ----
  attempt: {display: 'flex', flexDirection: 'column', width: {default: 440, [MID]: 'auto'}, flexGrow: {default: 0, [MID]: 1}, flexBasis: {default: 'auto', [MID]: 0}, minWidth: 0, flexShrink: {default: 0, [MID]: 1}, borderInlineStartWidth: {default: 1, [MID]: 0}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 20, outline: 'none'},
  you: {alignSelf: 'flex-end', maxWidth: '90%', paddingBlock: 9, paddingInline: 14, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--k-turn)', fontSize: '0.9375rem', lineHeight: '23px', overflowWrap: 'anywhere', animationName: {default: land, [CALM]: 'none'}, animationDuration: '220ms'},
  ai: {fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty', animationName: {default: land, [CALM]: 'none'}, animationDuration: '220ms'},
  peek: {marginTop: 4, textDecorationLine: 'underline', textUnderlineOffset: 3},
  sent: {marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', whiteSpace: 'pre-wrap', fontSize: '0.8125rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  dock: {flexShrink: 0, paddingInline: {default: 12, [PHONE]: 10}, paddingBottom: 12, display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 720, marginInline: 'auto', boxSizing: 'border-box'},
  preview: {borderRadius: 14, paddingInline: 16, paddingBlock: 12, backgroundColor: 'var(--k-wash)', maxHeight: 190, overflowY: 'auto', whiteSpace: 'pre-wrap', textWrap: 'pretty'},
  previewName: {display: 'block', marginBottom: 4, fontWeight: 600, fontSize: '0.8125rem', lineHeight: '18px'},
  given: {color: 'var(--color-text-accent)', fontWeight: 600},
  assumed: {color: 'var(--color-text-accent)', textDecorationLine: 'underline', textDecorationStyle: 'dotted', textUnderlineOffset: 3},
  box: {borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 8px 28px var(--k-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 8px 28px var(--k-shadow)'}},
  menu: {listStyle: 'none', margin: 0, padding: 6, maxHeight: 236, overflowY: 'auto', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  menuName: {paddingInline: 10, paddingTop: 6, paddingBottom: 2, fontWeight: 600, fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  option: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 12, alignItems: 'center', minHeight: 36, paddingInline: 10, borderRadius: 14, cursor: 'pointer'},
  optionOn: {backgroundColor: 'var(--color-accent-muted)'},
  optionNote: {textAlign: 'end'},
  hint: {paddingInline: 16, paddingBlock: 12, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  line: {display: 'flex', alignItems: 'flex-end', gap: 8, paddingInlineStart: 16, paddingInlineEnd: 8, paddingBlock: 8},
  slots: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, flexGrow: 1, minWidth: 0, minHeight: 36, fontSize: '1rem', lineHeight: '24px'},
  text: {flexGrow: 1, minWidth: 0, height: 36, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1rem', '::placeholder': {color: 'var(--color-text-secondary)'}},
  slot: {position: 'relative', display: 'inline-block', maxWidth: '100%', height: 28, minWidth: 40, paddingInline: 8, borderRadius: 8, boxSizing: 'border-box', lineHeight: '28px', backgroundColor: 'var(--color-accent-muted)', boxShadow: {default: 'none', ':focus-within': 'inset 0 0 0 1.5px var(--color-accent)'}},
  slotOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  slotGhost: {display: 'block', visibility: 'hidden', whiteSpace: 'pre', overflow: 'hidden'},
  slotField: {position: 'absolute', inset: 0, width: '100%', height: '100%', boxSizing: 'border-box', paddingInline: 8, borderWidth: 0, outline: 'none', borderRadius: 8, backgroundColor: 'transparent', color: 'var(--color-text-accent)', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', '::placeholder': {color: 'var(--color-text-accent)', opacity: 0.75}},
  extra: {flexBasis: 90, height: 28},
  send: {display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 18, color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', outlineOffset: 2, opacity: {default: 1, ':disabled': 0.35}, cursor: {default: 'pointer', ':disabled': 'default'}},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

/** A kestrel's wing, drawn as a slash. */
function KestrelMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)} style={{fill: 'var(--color-accent)'}}>
      <path d="M18.500 1.500c2.600 6.700-.6 16.400-11 23 1.700-4.200 2.600-7.300 2.700-9.700-1.900 1.900-3.900 3-6.200 3.500C10.300 13.700 14.900 8.300 18.500 1.500Z" />
      <path d="M22.500 9.500c.4 5.200-2.300 10.600-8 14.300 3.500-4.600 6-9.200 8-14.300Z" opacity="0.5" />
    </svg>
  );
}

function CommandName(props: {name: string; isOff?: boolean}) {
  return (
    <>
      <span {...stylex.props(props.isOff ? s.off : s.slash)}>/</span>
      {props.name}
    </>
  );
}

function CatalogRow(props: {command: Command; isOn: boolean; isTaken: boolean; onPick: () => void}) {
  const {command} = props;
  return (
    <Tap aria-current={props.isOn || undefined} xstyle={[s.row, props.isOn && s.rowOn]} onClick={props.onPick}>
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.rowName, s.truncate, !command.isOn && s.off)}>
          <CommandName name={command.name} isOff={!command.isOn} />
        </span>
        <span {...stylex.props(s.small, s.truncate)}>{command.note}</span>
      </span>
      {props.isTaken ? (
        <span {...stylex.props(s.warn)} style={{display: 'grid'}}>
          <Icon icon={TriangleAlertIcon} size="sm" color="inherit" label="Name already used" />
        </span>
      ) : (
        !command.isOn && <span {...stylex.props(s.small)}>Off</span>
      )}
    </Tap>
  );
}

function PromptText(props: {prompt: string}) {
  return parts(props.prompt).map((part, i) => (
    <span key={i} {...stylex.props(part.name !== undefined && s.blank)}>
      {part.text}
    </span>
  ));
}

function PromptField(props: {prompt: string; isFixed: boolean; onChange: (prompt: string) => void}) {
  return (
    <div {...stylex.props(s.prompt, props.isFixed && s.promptFixed)}>
      <div aria-hidden={!props.isFixed} {...stylex.props(s.mirror)}>
        <PromptText prompt={props.prompt} />
        {'\\u200b'}
      </div>
      {!props.isFixed && <textarea aria-label="Prompt" spellCheck={false} value={props.prompt} onChange={event => props.onChange(event.target.value)} {...stylex.props(s.area)} />}
    </div>
  );
}

function BlankRow(props: {name: string; blank: Blank; isFixed: boolean; onChange: (next: Blank) => void}) {
  const {blank} = props;
  return (
    <div {...stylex.props(s.blankRow)}>
      <span {...stylex.props(s.blank, s.blankName, s.truncate)}>{props.name}</span>
      <Selector label={\`What \${props.name} suggests\`} isLabelHidden size="sm" options={SOURCES} value={blank.source} isReadOnly={props.isFixed} onChange={(value: string) => props.onChange({...blank, source: value as Source})} />
      <TextInput label={\`Used when \${props.name} is empty\`} isLabelHidden size="sm" placeholder="Nothing" value={blank.fallback} isReadOnly={props.isFixed} onChange={fallback => props.onChange({...blank, fallback})} />
      {blank.source === 'choice' && (
        <div {...stylex.props(s.choices)}>
          <TextInput label={\`Choices for \${props.name}, separated by commas\`} isLabelHidden size="sm" placeholder="Separate choices with commas" value={blank.choices ?? ''} isReadOnly={props.isFixed} onChange={choices => props.onChange({...blank, choices})} />
        </div>
      )}
    </div>
  );
}

function Editor(props: {command: Command; isTaken: boolean; onChange: (change: Partial<Command>) => void; onCopy: () => void; onDelete: () => void}) {
  const {command} = props;
  const isFixed = command.group !== 'yours';
  const names = blanksIn(command.prompt);
  const addBlank = () => {
    let n = 1;
    while (names.includes(\`blank-\${n}\`)) n += 1;
    props.onChange({prompt: \`\${command.prompt.trimEnd()} {{blank-\${n}}}\`});
  };
  return (
    <div {...stylex.props(s.editor)}>
      <div {...stylex.props(s.editorHead)}>
        <h2 {...stylex.props(s.title, s.grow)}>
          <CommandName name={command.name || 'unnamed'} />
        </h2>
        <Switch label={command.isOn ? 'On' : 'Off'} labelPosition="start" size="sm" value={command.isOn} onChange={isOn => props.onChange({isOn})} />
        <MoreMenu
          label="Command actions"
          alignment="end"
          items={[
            {id: 'copy', label: 'Duplicate', icon: CopyIcon, onClick: props.onCopy},
            ...(isFixed ? [] : [{id: 'delete', label: 'Delete', icon: Trash2Icon, variant: 'destructive' as const, onClick: props.onDelete}]),
          ]}
        />
      </div>

      {isFixed ? (
        <div {...stylex.props(s.tips)}>
          <span>
            {command.note}. Built in, used {command.uses} times.
          </span>
          <Button label="Duplicate to edit" size="sm" variant="secondary" onClick={props.onCopy} />
        </div>
      ) : (
        <div {...stylex.props(s.fields)}>
          <TextInput
            label="Name"
            value={command.name}
            startIcon={<span {...stylex.props(s.slash)}>/</span>}
            onChange={name => props.onChange({name: name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '')})}
            status={props.isTaken ? {type: 'error', message: \`/\${command.name} is taken\`} : command.name === '' ? {type: 'error', message: 'Add a name'} : undefined}
          />
          <TextInput label="Shown in the menu" value={command.note} onChange={note => props.onChange({note})} />
        </div>
      )}

      <div>
        <div {...stylex.props(s.label)}>
          <span {...stylex.props(s.strong)}>Prompt</span>
          {!isFixed && <span {...stylex.props(s.small)}>Wrap a word in {'{{ }}'} to make it a blank</span>}
        </div>
        <PromptField prompt={command.prompt} isFixed={isFixed} onChange={prompt => props.onChange({prompt})} />
      </div>

      <div>
        <div {...stylex.props(s.label)}>
          <span {...stylex.props(s.strong)}>Blanks</span>
          {!isFixed && <Button label="Add a blank" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="xsm" />} onClick={addBlank} />}
        </div>
        {names.length > 0 ? (
          <>
            <div {...stylex.props(s.blankRow, s.blankHeads, s.small)} aria-hidden="true">
              <span />
              <span>Suggests</span>
              <span>If left empty</span>
            </div>
            {names.map(name => (
              <BlankRow key={name} name={name} blank={blankOf(command, name)} isFixed={isFixed} onChange={next => props.onChange({blanks: {...command.blanks, [name]: next}})} />
            ))}
          </>
        ) : (
          <span {...stylex.props(s.small)}>None. This command sends the same prompt every time.</span>
        )}
      </div>
    </div>
  );
}

/** The prompt with blanks filled in. Dotted words came from the defaults. */
function Preview(props: {command: Command; values: Record<string, string>; extra: string}) {
  return (
    <div {...stylex.props(s.preview, s.small)} tabIndex={0} role="group" aria-label="What will be sent">
      <span {...stylex.props(s.previewName)}>Sends</span>
      {parts(props.command.prompt).map((part, i) => {
        const value = part.name ? props.values[part.name] : undefined;
        return (
          <span key={i} {...stylex.props(part.name !== undefined && (value ? s.given : s.assumed))}>
            {part.name ? value || blankOf(props.command, part.name).fallback || part.name : part.text}
          </span>
        );
      })}
      {props.extra.trim() && \`\\n\\n\${props.extra.trim()}\`}
    </div>
  );
}

function MenuOption(props: {id: string; isOn: boolean; label: ReactNode; note: string; onHover: () => void; onPick: () => void}) {
  return (
    <li
      id={props.id}
      role="option"
      aria-selected={props.isOn}
      ref={node => {
        if (props.isOn) node?.scrollIntoView({block: 'nearest'});
      }}
      onPointerMove={props.onHover}
      onMouseDown={event => event.preventDefault()}
      onClick={props.onPick}
      {...stylex.props(s.option, props.isOn && s.optionOn)}>
      <span {...stylex.props(s.strong)}>{props.label}</span>
      <span {...stylex.props(s.small, s.truncate, s.optionNote)}>{props.note}</span>
    </li>
  );
}

interface Turn {
  id: number;
  who: 'you' | 'ai';
  text: string;
  sent?: string;
}

function SentTurn(props: {turn: Turn}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <div {...stylex.props(s.you)}>
      {props.turn.text}
      {props.turn.sent && (
        <Tap aria-expanded={isOpen} xstyle={[s.small, s.peek]} style={{display: 'block'}} onClick={() => setOpen(!isOpen)}>
          {isOpen ? 'Hide the prompt' : 'Show the prompt'}
        </Tap>
      )}
      {isOpen && <div {...stylex.props(s.sent)}>{props.turn.sent}</div>}
    </div>
  );
}

// ============= THE COMPOSER =============

interface Draft {
  /** The command being filled in, or null while the box holds plain text. */
  commandId: string | null;
  text: string;
  values: Record<string, string>;
  extra: string;
}
const EMPTY: Draft = {commandId: null, text: '', values: {}, extra: ''};

function Slot(props: {name: string; value: string; isOn: boolean; isMenuOpen: boolean; onFocus: () => void; onChange: (value: string) => void; onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void}) {
  return (
    <span {...stylex.props(s.slot, props.isOn && s.slotOn)}>
      <span aria-hidden="true" {...stylex.props(s.slotGhost)}>
        {props.value || props.name}
      </span>
      <input data-slot={props.name} aria-label={props.name} role="combobox" aria-expanded={props.isOn && props.isMenuOpen} aria-controls="kestrel-menu" autoComplete="off" spellCheck={false} placeholder={props.name} value={props.value} onFocus={props.onFocus} onChange={event => props.onChange(event.target.value)} onKeyDown={props.onKeyDown} {...stylex.props(s.slotField)} />
    </span>
  );
}

function TryIt(props: {commands: Command[]; draft: Draft; startSlot: string | null; onDraft: (draft: Draft) => void; onPick: (id: string) => void; onRun: (command: Command) => void}) {
  const {commands, draft} = props;
  const command = commands.find(item => item.id === draft.commandId);
  const names = command ? blanksIn(command.prompt) : [];
  const [slot, setSlot] = useState<string | null>(props.startSlot);
  const [isShut, setShut] = useState(false);
  const [index, setIndex] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([
    {id: 1, who: 'you', text: '/review fix/retry-key bugs', sent: fill(COMMANDS[4], {branch: 'fix/retry-key', focus: 'bugs'}, '')},
    {id: 2, who: 'ai', text: COMMANDS[4].reply},
  ]);
  const box = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(3);
  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  useEffect(() => log.current?.scrollTo({top: log.current.scrollHeight, behavior: turns.length > 2 ? 'smooth' : 'auto'}), [turns.length]);

  const focus = (selector: string) =>
    requestAnimationFrame(() => {
      const field = box.current?.querySelector<HTMLInputElement>(selector);
      field?.focus();
      field?.setSelectionRange(field.value.length, field.value.length);
    });
  const goTo = (name: string | undefined) => {
    setShut(false);
    setSlot(name ?? null);
    focus(name ? \`[data-slot="\${name}"]\` : '[data-extra]');
  };

  const typed = command ? null : /^\\/([\\w-]*)$/.exec(draft.text)?.[1];
  const matches = typed === undefined || typed === null ? [] : commands.filter(item => (typed.length > 2 ? \`\${item.name} \${item.note}\` : item.name).toLowerCase().includes(typed.toLowerCase())).sort((a, b) => Number(b.name.startsWith(typed)) - Number(a.name.startsWith(typed)));
  const blank = command && slot && names.includes(slot) ? blankOf(command, slot) : null;
  const value = slot ? (draft.values[slot] ?? '') : '';
  const supply = blank ? optionsFor(blank) : [];
  const isExact = supply.some(option => option.value === value);
  const options = value === '' || isExact ? supply : supply.filter(option => option.value.toLowerCase().includes(value.toLowerCase()));
  const isCommandMenu = !command && matches.length > 0 && !isShut;
  const isSlotMenu = blank !== null && options.length > 0 && !isShut;
  const size = isCommandMenu ? matches.length : options.length;
  const at = Math.min(index, Math.max(0, size - 1));

  useEffect(() => setIndex(0), [typed, slot, draft.commandId]);

  const take = (item: Command) => {
    props.onPick(item.id);
    props.onDraft({commandId: item.id, text: '', values: {}, extra: ''});
    goTo(blanksIn(item.prompt)[0]);
  };
  const set = (name: string, next: string) => {
    setShut(false);
    setIndex(0);
    props.onDraft({...draft, values: {...draft.values, [name]: next}});
  };
  const after = (name: string) => names[names.indexOf(name) + 1];
  const run = () => {
    const say = (turn: Omit<Turn, 'id'>) => setTurns(now => [...now, {...turn, id: nextId.current++}]);
    if (command) {
      const line = [\`/\${command.name}\`, ...names.map(name => draft.values[name] || blankOf(command, name).fallback).filter(Boolean), draft.extra].filter(Boolean).join(' ');
      say({who: 'you', text: line, sent: fill(command, draft.values, draft.extra)});
      props.onRun(command);
      timers.current.push(window.setTimeout(() => say({who: 'ai', text: command.reply}), 900));
    } else {
      const text = draft.text.trim();
      if (!text) return;
      say({who: 'you', text});
      timers.current.push(window.setTimeout(() => say({who: 'ai', text: text.startsWith('/') ? \`There is no command called \${text.split(' ')[0]}. Type / to see the ones that are on.\` : 'Got it. Type / when you want to use one of your commands.'}), 700));
    }
    props.onDraft(EMPTY);
    setSlot(null);
    focus('[data-text]');
  };
  const leave = () => {
    props.onDraft({...EMPTY, text: command ? \`/\${command.name}\` : ''});
    setSlot(null);
    setShut(false);
    focus('[data-text]');
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const isOpen = isCommandMenu || isSlotMenu;
    if (isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setIndex((at + (event.key === 'ArrowDown' ? 1 : -1) + size) % size);
    } else if (isCommandMenu && (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey))) {
      event.preventDefault();
      take(matches[at]);
    } else if (command && slot && event.currentTarget.dataset.slot && (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey))) {
      event.preventDefault();
      if (isSlotMenu && !isExact) {
        props.onDraft({...draft, values: {...draft.values, [slot]: options[at].value}});
      } else if (isSlotMenu && index > 0) {
        props.onDraft({...draft, values: {...draft.values, [slot]: options[at].value}});
      }
      goTo(after(slot));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run();
    } else if (event.key === 'Backspace' && command && event.currentTarget.value === '') {
      event.preventDefault();
      const previous = event.currentTarget.dataset.slot ? names[names.indexOf(event.currentTarget.dataset.slot) - 1] : names[names.length - 1];
      if (previous) goTo(previous);
      else leave();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (isOpen) {
        setShut(true);
      } else {
        props.onDraft(EMPTY);
        setSlot(null);
        focus('[data-text]');
      }
    }
  };

  return (
    <section aria-label="Try it" {...stylex.props(s.attempt)}>
      <div ref={log} role="log" aria-label="Conversation" tabIndex={0} {...stylex.props(s.log)}>
        {turns.map(turn =>
          turn.who === 'you' ? (
            <SentTurn key={turn.id} turn={turn} />
          ) : (
            <div key={turn.id} {...stylex.props(s.ai)}>
              {turn.text}
            </div>
          ),
        )}
      </div>
      <div {...stylex.props(s.dock)}>
        {command && <Preview command={command} values={draft.values} extra={draft.extra} />}
        <div ref={box} {...stylex.props(s.box)}>
          {isCommandMenu && (
            <ul id="kestrel-menu" role="listbox" aria-label="Commands" {...stylex.props(s.menu)}>
              {matches.map((item, i) => (
                <MenuOption key={item.id} id={\`option-\${item.id}\`} isOn={i === at} label={<CommandName name={item.name} />} note={item.note} onHover={() => setIndex(i)} onPick={() => take(item)} />
              ))}
            </ul>
          )}
          {isSlotMenu && slot && (
            <ul id="kestrel-menu" role="listbox" aria-label={slot} {...stylex.props(s.menu)}>
              {options.map((option, i) => (
                <MenuOption
                  key={option.value}
                  id={\`option-\${i}\`}
                  isOn={i === at}
                  label={option.value}
                  note={option.value === blank?.fallback ? 'If left empty' : option.note}
                  onHover={() => setIndex(i)}
                  onPick={() => {
                    props.onDraft({...draft, values: {...draft.values, [slot]: option.value}});
                    goTo(after(slot));
                  }}
                />
              ))}
            </ul>
          )}
          {!command && typed !== undefined && typed !== null && matches.length === 0 && <div {...stylex.props(s.hint, s.small)}>No command starts with /{typed}</div>}
          <div {...stylex.props(s.line)}>
            {command ? (
              <div {...stylex.props(s.slots)}>
                <span {...stylex.props(s.strong)}>
                  <CommandName name={command.name} />
                </span>
                {names.map(name => (
                  <Slot
                    key={name}
                    name={name}
                    value={draft.values[name] ?? ''}
                    isOn={slot === name}
                    isMenuOpen={isSlotMenu}
                    onFocus={() => {
                      setSlot(name);
                      setShut(false);
                    }}
                    onChange={next => set(name, next)}
                    onKeyDown={onKey}
                  />
                ))}
                <input data-extra="" aria-label="Anything to add" placeholder={names.length === 0 ? 'Anything to add' : 'Add note'} value={draft.extra} onFocus={() => setSlot(null)} onChange={event => props.onDraft({...draft, extra: event.target.value})} onKeyDown={onKey} {...stylex.props(s.text, s.extra)} />
              </div>
            ) : (
              <input
                data-text=""
                role="combobox"
                aria-label="Message"
                aria-expanded={isCommandMenu}
                aria-controls="kestrel-menu"
                aria-activedescendant={isCommandMenu ? \`option-\${matches[at].id}\` : undefined}
                autoComplete="off"
                spellCheck={false}
                placeholder="Type / for commands"
                value={draft.text}
                onChange={event => {
                  setShut(false);
                  const direct = /^\\/([\\w-]+) $/.exec(event.target.value);
                  const named = direct && commands.find(item => item.name === direct[1]);
                  if (named) take(named);
                  else props.onDraft({...draft, text: event.target.value});
                }}
                onKeyDown={onKey}
                {...stylex.props(s.text)}
              />
            )}
            <button type="button" aria-label="Send" disabled={!command && draft.text.trim() === ''} onClick={run} {...stylex.props(s.tap, s.send)}>
              <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function AiChatSlashCommands() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isMid = useMediaQuery('(max-width: 1199px)');
  const [commands, setCommands] = useState(COMMANDS);
  const [openId, setOpenId] = useState('release-notes');
  const [text, setText] = useState('');
  const [pane, setPane] = useState<'edit' | 'try'>('edit');
  const [isInside, setInside] = useState(false);
  const [removed, setRemoved] = useState<{command: Command; at: number} | null>(null);
  const [draft, setDraft] = useState<Draft>({commandId: 'release-notes', text: '', values: {since: '5.9'}, extra: ''});
  const nextId = useRef(1);

  /** Built-in names win. Among yours, the first one keeps the name. */
  const taken = useMemo(() => {
    const ranked = [...commands.filter(item => item.group !== 'yours'), ...commands.filter(item => item.group === 'yours').reverse()];
    return new Set(ranked.filter((item, i) => ranked.findIndex(other => other.name === item.name) < i).map(item => item.id));
  }, [commands]);
  const usable = commands.filter(item => item.isOn && item.name !== '' && !taken.has(item.id));
  const query = text.trim().toLowerCase().replace(/^\\//, '');
  const shown = commands.filter(item => \`\${item.name} \${item.note}\`.toLowerCase().includes(query));
  const open = commands.find(item => item.id === openId) ?? commands[0];
  const edit = (id: string, change: Partial<Command>) => setCommands(now => now.map(item => (item.id === id ? {...item, ...change} : item)));

  const select = (id: string) => {
    setOpenId(id);
    setInside(true);
    if (!isPhone) setDraft({commandId: id, text: '', values: {}, extra: ''});
  };
  const add = (from?: Command) => {
    const id = \`mine-\${nextId.current++}\`;
    let name = from ? \`my-\${from.name}\` : 'new-command';
    let n = 2;
    while (commands.some(item => item.name === name)) name = \`\${from ? \`my-\${from.name}\` : 'new-command'}-\${n++}\`;
    const next: Command = from ? {...from, id, name, group: 'yours', uses: 0} : {id, name, note: 'What it does', group: 'yours', prompt: 'Look at {{file}} and tell me ', blanks: {file: {source: 'file', fallback: 'the open file'}}, isOn: true, uses: 0, reply: 'Done. This is where the answer to your new command appears.'};
    setCommands([next, ...commands]);
    setOpenId(id);
    setInside(true);
    setPane('edit');
    setText('');
    setDraft({commandId: id, text: '', values: {}, extra: ''});
  };
  const remove = (id: string) => {
    const at = commands.findIndex(item => item.id === id);
    setRemoved({command: commands[at], at});
    const left = commands.filter(item => item.id !== id);
    setCommands(left);
    setOpenId(left[Math.min(at, left.length - 1)].id);
    setInside(false);
    if (draft.commandId === id) setDraft(EMPTY);
  };

  const catalog = (
    <nav aria-label="Commands" {...stylex.props(s.catalog)}>
      <div {...stylex.props(s.search)}>
        <TextInput label="Find a command" isLabelHidden placeholder="Find a command" value={text} onChange={setText} startIcon={SearchIcon} hasClear />
      </div>
      <div {...stylex.props(s.list)}>
        {GROUPS.map(group => {
          const rows = shown.filter(item => item.group === group.id);
          if (rows.length === 0) return null;
          return (
            <section key={group.id} aria-label={group.name}>
              <h2 {...stylex.props(s.groupName)}>{group.name}</h2>
              {rows.map(item => (
                <CatalogRow key={item.id} command={item} isOn={item.id === openId && !isPhone} isTaken={taken.has(item.id)} onPick={() => select(item.id)} />
              ))}
            </section>
          );
        })}
        {shown.length === 0 && (
          <div style={{paddingTop: 48}}>
            <EmptyState isCompact title={\`No command matches “\${text.trim()}”\`} actions={<Button label="Clear search" size="sm" variant="secondary" onClick={() => setText('')} />} />
          </div>
        )}
      </div>
      {removed && (
        <div role="status" {...stylex.props(s.tips)} style={{padding: 12, flexWrap: 'nowrap'}}>
          <span {...stylex.props(s.grow, s.truncate)}>Deleted /{removed.command.name}</span>
          <span style={{display: 'inline-flex', flexShrink: 0}}>
            <Button
              label="Undo"
              size="sm"
              variant="secondary"
              onClick={() => {
                setCommands([...commands.slice(0, removed.at), removed.command, ...commands.slice(removed.at)]);
                setOpenId(removed.command.id);
                setRemoved(null);
              }}
            />
            <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="xsm" />} onClick={() => setRemoved(null)} />
          </span>
        </div>
      )}
    </nav>
  );
  const editor = (
    <main {...stylex.props(s.pane)}>
      <Editor key={open.id} command={open} isTaken={taken.has(open.id)} onChange={change => edit(open.id, change)} onCopy={() => add(open)} onDelete={() => remove(open.id)} />
    </main>
  );
  const attempt = (
    <TryIt
      commands={usable}
      draft={draft}
      startSlot={draft.commandId === 'release-notes' && draft.values.since ? 'audience' : null}
      onDraft={setDraft}
      onPick={setOpenId}
      onRun={command => edit(command.id, {uses: command.uses + 1})}
    />
  );
  const switcher = (
    <SegmentedControl label="View" size="sm" value={pane} onChange={value => setPane(value as 'edit' | 'try')}>
      <SegmentedControlItem value="edit" label={isPhone ? 'Commands' : 'Edit'} />
      <SegmentedControlItem value="try" label="Try it" />
    </SegmentedControl>
  );
  const isInEditor = isPhone && isInside && pane === 'edit';

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <header {...stylex.props(s.bar)}>
        {isInEditor ? <IconButton label="Back to commands" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setInside(false)} /> : <KestrelMark />}
        <span {...stylex.props(s.grow)}>{!isPhone && <Heading level={4} accessibilityLevel={1}>Commands</Heading>}</span>
        {isMid && switcher}
        <Button label="New command" variant="primary" isIconOnly={isPhone} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => add()} />
      </header>
      <div {...stylex.props(s.panes)}>
        {isPhone ? pane === 'try' ? attempt : isInside ? editor : catalog : null}
        {!isPhone && (
          <>
            {catalog}
            {(!isMid || pane === 'edit') && editor}
            {(!isMid || pane === 'try') && attempt}
          </>
        )}
      </div>
    </div>
  );
}
`;export{e as default};