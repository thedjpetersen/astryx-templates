var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Advanced Mail Search: "Trawl" finds mail with a query made of chips.
 *
 * Frame: saved-search rail (LayoutPanel start, 248px) | query, filters and
 * results (LayoutContent) | message preview (LayoutPanel end, 392px).
 *
 * Interaction contract:
 * - One list of chips is the whole query. The bar, the filter menus, the month
 *   chart, the preview's shortcuts and saved searches all read and write it.
 * - Typing suggests operators, people and labels. \`from:dana\` or \`-label:x\`
 *   becomes a chip on Enter. Backspace in an empty field removes the last one.
 * - A chip's operator toggles "not"; its value turns back into text to edit.
 * - Same operator means OR, different operators mean AND.
 * - Filter menus show how many results each option would leave.
 * - No results: the page says which chip to drop and what that would find.
 *
 * Responsive contract:
 * - >=1200px: rail, results and preview.
 * - 820-1199px: rail and results; the preview opens in an end Drawer.
 * - <820px: the rail moves to a Drawer too, filters scroll sideways, and rows
 *   put the snippet under the subject.
 *
 * Container policy: rows and hairlines. Only the query field and menus float.
 * Fixture policy: the day is fixed at Jul 2 2026; dates are plain strings.
 */

import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  BookmarkIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  FolderIcon,
  PaperclipIcon,
  SearchIcon,
  TagIcon,
  Trash2Icon,
  UserIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

interface Person {
  id: string;
  hue: string;
  name: string;
  address: string;
}

const PEOPLE: Person[] = [
  {id: 'dana', hue: 'var(--trawl-face-a)', name: 'Dana Whitfield', address: 'dana@haldenfreight.example'},
  {id: 'marcus', hue: 'var(--trawl-face-b)', name: 'Marcus Webb', address: 'marcus@haldenfreight.example'},
  {id: 'ines', hue: 'var(--trawl-face-c)', name: 'Inês Duarte', address: 'ines@corvid.example'},
  {id: 'theo', hue: 'var(--trawl-face-d)', name: 'Theo Lindqvist', address: 'theo@corvid.example'},
  {id: 'sofia', hue: 'var(--trawl-face-e)', name: 'Sofia Rossi', address: 'sofia@rossibrokers.example'},
  {id: 'billing', hue: 'var(--trawl-face-f)', name: 'Northwind Billing', address: 'billing@northwind.example'},
];
const ME = 'Priya Raman';

const LABELS = [
  {id: 'renewals', name: 'Renewals', color: 'var(--trawl-label-a)'},
  {id: 'invoices', name: 'Invoices', color: 'var(--trawl-label-b)'},
  {id: 'legal', name: 'Legal', color: 'var(--trawl-label-c)'},
  {id: 'claims', name: 'Claims', color: 'var(--trawl-label-d)'},
];
const FOLDERS = [
  {id: 'inbox', name: 'Inbox'},
  {id: 'archive', name: 'Archive'},
  {id: 'spam', name: 'Spam'},
];
const HAS = [
  {id: 'file', name: 'Any file'},
  {id: 'pdf', name: 'PDF'},
  {id: 'sheet', name: 'Spreadsheet'},
  {id: 'image', name: 'Image'},
];

type FileKind = 'pdf' | 'sheet' | 'image';
interface MailFile {
  name: string;
  kind: FileKind;
  size: string;
}
interface Mail {
  id: string;
  from: string;
  subject: string;
  body: string[];
  date: string;
  time: string;
  label?: string;
  folder: string;
  files: MailFile[];
}

const mail = (
  id: string,
  from: string,
  date: string,
  time: string,
  folder: string,
  label: string | undefined,
  subject: string,
  body: string[],
  files: MailFile[] = [],
): Mail => ({id, from, date, time, folder, label, subject, body, files});

const MAIL: Mail[] = [
  mail('a1', 'dana', '2026-07-01', '4:18 PM', 'inbox', 'renewals', 'Halden renewal: signed copy by Friday?', [
    'Hi Priya,',
    'Attached is the renewal with the two changes you asked for: the fuel surcharge is capped at 6%, and either side can leave with 60 days’ notice.',
    'If you can sign by Friday, we keep the 2025 rate for the whole term. After that the renewal goes to the new rate card on July 13.',
    'Dana',
  ], [
    {name: 'halden-renewal-v4.pdf', kind: 'pdf', size: '386 KB'},
    {name: 'rate-card-2026.xlsx', kind: 'sheet', size: '94 KB'},
  ]),
  mail('a2', 'ines', '2026-07-01', '11:02 AM', 'inbox', 'legal', 'Re: Halden renewal, notes on clause 9', [
    'Clause 9 is fine now. The 60-day exit works for both sides.',
    'One question before you sign the renewal: do we still need the cold-chain annex? Nobody has used it since February.',
  ]),
  mail('a3', 'theo', '2026-06-30', '3:40 PM', 'inbox', 'renewals', 'Budget room for the Halden contract', [
    'We have $412,000 left for freight this year. The renewal at the 2025 rate fits; the new rate card does not, by about $19,000.',
  ], [{name: 'freight-budget-h2.xlsx', kind: 'sheet', size: '61 KB'}]),
  mail('a4', 'dana', '2026-06-24', '9:26 AM', 'inbox', 'renewals', 'Renewal draft, version 3', [
    'Version 3 is attached. I moved the insurance limits into their own section, as Inês asked.',
    'The renewal term is still 24 months from August 1.',
  ], [{name: 'halden-renewal-v3.pdf', kind: 'pdf', size: '371 KB'}]),
  mail('a5', 'marcus', '2026-06-22', '5:12 PM', 'archive', 'legal', 'Insurance certificate for 2026', [
    'Our new certificate is attached. It covers goods in transit up to $2 million per load and is valid until June 2027.',
  ], [{name: 'halden-insurance-2026.pdf', kind: 'pdf', size: '142 KB'}]),
  mail('a6', 'dana', '2026-06-11', '10:05 AM', 'archive', 'renewals', 'Lane volumes for the renewal pricing', [
    'Here are the volumes we used for pricing. Porto to Lyon grew by 18%, so it now has its own rate in the renewal.',
  ], [
    {name: 'lane-volumes-may.xlsx', kind: 'sheet', size: '208 KB'},
    {name: 'porto-lyon-lane.png', kind: 'image', size: '1.1 MB'},
  ]),
  mail('a7', 'billing', '2026-06-05', '6:00 AM', 'archive', 'invoices', 'Invoice 2214 for May', [
    'Your May invoice is attached. $31,870.00 is due on June 30.',
  ], [{name: 'invoice-2214.pdf', kind: 'pdf', size: '77 KB'}]),
  mail('a8', 'sofia', '2026-06-03', '2:31 PM', 'archive', 'renewals', 'Two other quotes, in case Halden will not move', [
    'I asked Bluefin and Relay to quote on the same lanes. Relay is 4% cheaper but has no refrigerated trucks before October.',
  ], [{name: 'quote-comparison.xlsx', kind: 'sheet', size: '45 KB'}]),
  mail('a9', 'dana', '2026-05-27', '1:15 PM', 'archive', 'claims', 'Damaged pallets on load 8841', [
    'I am sorry about load 8841. The photos are attached and the claim is open. Four pallets were hit, about $2,300.',
    'This will not affect the renewal. I have asked Marcus to settle it within two weeks.',
  ], [
    {name: 'load-8841-side.jpg', kind: 'image', size: '2.4 MB'},
    {name: 'load-8841-label.jpg', kind: 'image', size: '1.9 MB'},
  ]),
  mail('a10', 'dana', '2026-05-19', '4:44 PM', 'archive', 'renewals', 'First draft of the renewal', [
    'The first draft is attached. The open points are the fuel surcharge, the notice period and the insurance limits.',
  ], [{name: 'halden-renewal-v1.pdf', kind: 'pdf', size: '352 KB'}]),
  mail('a11', 'theo', '2026-05-12', '9:50 AM', 'archive', 'invoices', 'Halden is billing the old surcharge', [
    'The April invoice uses 9% instead of 7%. That is $1,140 too much. Can you ask Dana for a credit note?',
  ]),
  mail('a12', 'dana', '2026-05-06', '8:38 AM', 'archive', undefined, 'Call notes, May 5', [
    'Thanks for the call. You want a shorter notice period and a cap on fuel. I will bring both to Marcus this week.',
  ]),
  mail('a13', 'billing', '2026-05-05', '6:00 AM', 'archive', 'invoices', 'Invoice 2187 for April', [
    'Your April invoice is attached. $29,415.00 is due on May 31.',
  ], [{name: 'invoice-2187.pdf', kind: 'pdf', size: '76 KB'}]),
  mail('a14', 'dana', '2026-04-22', '3:05 PM', 'archive', 'renewals', 'Your contract ends on July 31', [
    'A reminder that the current contract ends on July 31. I would like to start the renewal early so nothing stops in August.',
    'The current terms are attached for reference.',
  ], [{name: 'halden-contract-2024.pdf', kind: 'pdf', size: '512 KB'}]),
  mail('a15', 'marcus', '2026-04-15', '12:20 PM', 'archive', 'legal', 'Data terms for shipment tracking', [
    'Tracking data stays in the EU and is deleted after 13 months. The signed terms are attached.',
  ], [{name: 'tracking-data-terms.pdf', kind: 'pdf', size: '198 KB'}]),
  mail('a16', 'sofia', '2026-04-09', '10:11 AM', 'archive', undefined, 'Coffee when you are in Porto?', [
    'I am at the terminal most mornings. Happy to talk about the freight market before you start the Halden renewal.',
  ]),
  mail('a17', 'dana', '2026-03-26', '2:48 PM', 'archive', undefined, 'Easter schedule and cut-off times', [
    'The last pickup before Easter is Thursday at noon. The full schedule is attached.',
  ], [{name: 'easter-schedule.pdf', kind: 'pdf', size: '64 KB'}]),
  mail('a18', 'billing', '2026-03-04', '6:00 AM', 'archive', 'invoices', 'Invoice 2121 for February', [
    'Your February invoice is attached. $27,960.00 is due on March 31.',
  ], [{name: 'invoice-2121.pdf', kind: 'pdf', size: '75 KB'}]),
  mail('a19', 'marcus', '2026-02-18', '4:02 PM', 'archive', 'claims', 'Claim settled for load 8310', [
    'We have paid $860 for load 8310. The settlement letter is attached.',
  ], [{name: 'settlement-8310.pdf', kind: 'pdf', size: '58 KB'}]),
  mail('a20', 'dana', '2026-02-10', '11:30 AM', 'archive', undefined, 'Cold-chain annex, unused so far', [
    'Your team has not booked a refrigerated truck since we added the annex. Shall we leave it out next time?',
  ]),
  mail('a21', 'theo', '2026-01-21', '9:15 AM', 'archive', 'invoices', 'Freight spend, 2025 in full', [
    'We spent $371,200 on freight in 2025, and 82% of it went to Halden. Worth remembering at renewal time.',
  ], [{name: 'freight-2025.xlsx', kind: 'sheet', size: '120 KB'}]),
  mail('a22', 'dana', '2025-12-16', '3:33 PM', 'archive', undefined, 'Thank you for a good year', [
    'We moved 1,284 loads for you this year and 97% arrived on time. Enjoy the holidays.',
  ]),
  mail('a23', 'sofia', '2025-11-20', '1:09 PM', 'spam', undefined, 'Freight rates for 2026, webinar', [
    'Join us for 40 minutes on next year’s rates. Every contract renewal starts with good numbers.',
  ]),
];

const MONTHS = [
  {key: '2025-11', label: 'Nov'},
  {key: '2025-12', label: 'Dec'},
  {key: '2026-01', label: 'Jan'},
  {key: '2026-02', label: 'Feb'},
  {key: '2026-03', label: 'Mar'},
  {key: '2026-04', label: 'Apr'},
  {key: '2026-05', label: 'May'},
  {key: '2026-06', label: 'Jun'},
  {key: '2026-07', label: 'Jul'},
];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const shortDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  const text = \`\${MONTH_NAMES[month - 1].slice(0, 3)} \${day}\`;
  return year === 2026 ? text : \`\${text}, \${year}\`;
};
const monthTitle = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return year === 2026 ? MONTH_NAMES[month - 1] : \`\${MONTH_NAMES[month - 1]} \${year}\`;
};
const nextMonth = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return month === 12 ? \`\${year + 1}-01\` : \`\${year}-\${String(month + 1).padStart(2, '0')}\`;
};

// ============= QUERY MODEL =============

type Op = 'from' | 'has' | 'label' | 'in' | 'after' | 'before' | 'text';
interface Chip {
  op: Op;
  value: string;
  isNot?: boolean;
}

const OPS: Array<{op: Exclude<Op, 'text'>; hint: string; icon: typeof UserIcon}> = [
  {op: 'from', hint: 'A person or address', icon: UserIcon},
  {op: 'has', hint: 'A file, PDF, spreadsheet or image', icon: PaperclipIcon},
  {op: 'label', hint: 'One of your labels', icon: TagIcon},
  {op: 'in', hint: 'Inbox, archive or spam', icon: FolderIcon},
  {op: 'after', hint: 'On or after a month', icon: CalendarIcon},
  {op: 'before', hint: 'Earlier than a month', icon: CalendarIcon},
];

const person = (id: string) => PEOPLE.find(entry => entry.id === id) ?? PEOPLE[0];
const labelOf = (id?: string) => LABELS.find(entry => entry.id === id);

function valueText(chip: Chip): string {
  if (chip.op === 'from') return person(chip.value).name;
  if (chip.op === 'label') return labelOf(chip.value)?.name ?? chip.value;
  if (chip.op === 'in') return FOLDERS.find(entry => entry.id === chip.value)?.name ?? chip.value;
  if (chip.op === 'has') return HAS.find(entry => entry.id === chip.value)?.name.replace(/^[A-Z](?=[a-z])/, char => char.toLowerCase()) ?? chip.value;
  if (chip.op === 'after' || chip.op === 'before') return shortDate(chip.value);
  return chip.value;
}
const chipKey = (chip: Chip) => \`\${chip.isNot ? '-' : ''}\${chip.op}:\${chip.value}\`;
const queryKey = (chips: Chip[]) => chips.map(chipKey).sort().join(' ');
const queryText = (chips: Chip[]) =>
  chips
    .map(chip => \`\${chip.isNot ? 'not ' : ''}\${chip.op === 'text' ? \`“\${chip.value}”\` : \`\${chip.op} \${valueText(chip)}\`}\`)
    .join(', ');

function matchesChip(item: Mail, chip: Chip): boolean {
  switch (chip.op) {
    case 'from':
      return item.from === chip.value;
    case 'has':
      return chip.value === 'file' ? item.files.length > 0 : item.files.some(file => file.kind === chip.value);
    case 'label':
      return item.label === chip.value;
    case 'in':
      return item.folder === chip.value;
    case 'after':
      return item.date >= chip.value;
    case 'before':
      return item.date < chip.value;
    case 'text':
      return \`\${item.subject} \${item.body.join(' ')} \${item.files.map(file => file.name).join(' ')} \${person(item.from).name}\`
        .toLowerCase()
        .includes(chip.value.toLowerCase());
  }
}

function search(chips: Chip[]): Mail[] {
  const excluded = chips.filter(chip => chip.isNot);
  const wanted = chips.filter(chip => !chip.isNot);
  const ops = [...new Set(wanted.map(chip => chip.op))];
  const hidesSpam = !wanted.some(chip => chip.op === 'in');
  return MAIL.filter(
    item =>
      !(hidesSpam && item.folder === 'spam') &&
      !excluded.some(chip => matchesChip(item, chip)) &&
      ops.every(op => {
        const group = wanted.filter(chip => chip.op === op);
        return op === 'text'
          ? group.every(chip => matchesChip(item, chip))
          : group.some(chip => matchesChip(item, chip));
      }),
  );
}

const termsOf = (chips: Chip[]) =>
  chips.filter(chip => chip.op === 'text' && !chip.isNot).map(chip => chip.value.toLowerCase());

function countHits(text: string, terms: string[]): number {
  const lower = text.toLowerCase();
  return terms.reduce((sum, term) => sum + lower.split(term).length - 1, 0);
}
const relevance = (item: Mail, terms: string[]) =>
  countHits(item.subject, terms) * 4 +
  countHits(item.files.map(file => file.name).join(' '), terms) * 2 +
  countHits(item.body.join(' '), terms);

const MONTH_LOOKUP = MONTHS.map(month => ({...month, name: month.label.toLowerCase()}));

/** Turns typed text such as \`-from:dana\` into a chip. */
function parseChip(raw: string): Chip | null {
  const text = raw.trim();
  if (!text) return null;
  const found = /^(-?)(from|has|label|in|after|before):(.+)$/i.exec(text);
  if (!found) {
    const bare = text.replace(/^["“]|["”]$/g, '');
    return bare.startsWith('-') && bare.length > 1
      ? {op: 'text', value: bare.slice(1), isNot: true}
      : {op: 'text', value: bare};
  }
  const op = found[2].toLowerCase() as Exclude<Op, 'text'>;
  const value = found[3].trim().toLowerCase();
  const isNot = found[1] === '-' || undefined;
  const pick = (list: Array<{id: string; name: string}>) =>
    list.find(entry => entry.id.startsWith(value) || entry.name.toLowerCase().includes(value))?.id;
  const resolved =
    op === 'from' ? pick(PEOPLE)
    : op === 'has' ? pick(HAS)
    : op === 'label' ? pick(LABELS)
    : op === 'in' ? pick(FOLDERS)
    : (() => {
        const month = MONTH_LOOKUP.find(entry => value.startsWith(entry.name) || entry.key === value);
        return month && \`\${month.key}-01\`;
      })();
  return resolved ? {op, value: resolved, isNot} : null;
}

interface SavedSearch {
  id: string;
  name: string;
  chips: Chip[];
}
const SAVED: SavedSearch[] = [
  {
    id: 's1',
    name: 'Halden renewal',
    chips: [
      {op: 'from', value: 'dana'},
      {op: 'has', value: 'file'},
      {op: 'after', value: '2026-04-01'},
      {op: 'text', value: 'renewal'},
    ],
  },
  {id: 's2', name: 'Invoices as PDF', chips: [{op: 'label', value: 'invoices'}, {op: 'has', value: 'pdf'}]},
  {id: 's3', name: 'Load photos', chips: [{op: 'has', value: 'image'}, {op: 'from', value: 'dana'}]},
  {id: 's4', name: 'Legal, this quarter', chips: [{op: 'label', value: 'legal'}, {op: 'after', value: '2026-04-01'}]},
  {id: 's5', name: 'From Halden, no renewal', chips: [{op: 'from', value: 'dana'}, {op: 'from', value: 'marcus'}, {op: 'text', value: 'renewal', isNot: true}]},
];

const plural = (count: number, one: string, many = \`\${one}s\`) => \`\${count} \${count === 1 ? one : many}\`;

// ============= STYLES =============

const TOKENS = {
  '--color-accent': 'light-dark(#A93E12, #FFA582)',
  '--color-text-accent': 'light-dark(#A93E12, #FFA582)',
  '--color-on-accent': 'light-dark(#FFFFFF, #351304)',
  '--color-accent-muted': 'light-dark(rgba(169, 62, 18, 0.08), rgba(255, 165, 130, 0.13))',
  '--trawl-rail': 'light-dark(#FAF7F4, #19191B)',
  '--trawl-chip': 'light-dark(#F4EDE7, #35322F)',
  '--trawl-chip-not': 'light-dark(#FBE6E4, #47292A)',
  '--trawl-not-text': 'light-dark(#A32A20, #FFA79D)',
  '--trawl-mark': 'light-dark(#FFE59A, #6B5312)',
  '--trawl-mark-text': 'light-dark(#2B2205, #FFF0C2)',
  '--trawl-out': 'light-dark(#D9A48C, #8A5B47)',
  '--trawl-rest': 'light-dark(#E6DFD9, #3B3836)',
  '--trawl-label-a': 'light-dark(#2F7D5B, #6DC79E)',
  '--trawl-label-b': 'light-dark(#3565C0, #8FB2FF)',
  '--trawl-label-c': 'light-dark(#7B4FB5, #C5A3F2)',
  '--trawl-label-d': 'light-dark(#B0801A, #E8BE5C)',
  '--trawl-face-a': 'light-dark(#1F6F78, #7CC9D2)',
  '--trawl-face-b': 'light-dark(#8A5A12, #E6B566)',
  '--trawl-face-c': 'light-dark(#7446A8, #C8A8F0)',
  '--trawl-face-d': 'light-dark(#2F6B3F, #8CCB9A)',
  '--trawl-face-e': 'light-dark(#A63A62, #F2A0BE)',
  '--trawl-face-f': 'light-dark(#41608F, #A0BDEB)',
  '--trawl-pdf': 'light-dark(#C43D2F, #FF8E80)',
  '--trawl-sheet': 'light-dark(#2F7D5B, #6DC79E)',
  '--trawl-image': 'light-dark(#3565C0, #8FB2FF)',
} as CSSProperties;

const PHONE = '@media (max-width: 819px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const QUIET = 'var(--color-text-secondary)';
const HAIR = 'var(--color-border)';

const s = stylex.create({
  root: {height: '100dvh', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-primary)', backgroundColor: 'var(--color-background-surface)'},
  grow: {flexGrow: 1},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  strong: {fontWeight: 600},

  // ---- rail ----
  rail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--trawl-rail)'},
  railInDrawer: {flexGrow: 1, height: 'auto', backgroundColor: 'transparent'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, height: 64, paddingInline: 18, flexShrink: 0},
  brandName: {fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em'},
  drawerFrame: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  drawerHead: {flexShrink: 0, paddingInline: 18, paddingTop: 14, paddingBottom: 6},
  railTitle: {paddingInline: 18, paddingTop: 10, paddingBottom: 6, fontSize: 12, fontWeight: 600, color: QUIET},
  railList: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8, margin: 0, listStyle: 'none'},
  saved: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  savedOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  savedButton: {
    flexGrow: 1,
    minWidth: 0,
    paddingBlock: 9,
    paddingInlineStart: 10,
    paddingInlineEnd: 38,
    borderWidth: 0,
    borderRadius: 10,
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  savedName: {display: 'block', fontWeight: 500},
  savedNameOn: {fontWeight: 600, color: 'var(--color-text-accent)'},
  savedQuery: {display: 'block', fontSize: 12, lineHeight: '17px', color: QUIET},
  savedCount: {
    position: 'absolute',
    insetInlineEnd: 12,
    top: 9,
    fontSize: 13,
    color: QUIET,
    fontVariantNumeric: 'tabular-nums',
    opacity: {default: 1, ':is(li:hover > *)': 0, ':is(li:focus-within > *)': 0},
    pointerEvents: 'none',
  },
  savedDelete: {
    position: 'absolute',
    insetInlineEnd: 4,
    top: 5,
    opacity: {default: 0, ':is(li:hover > *)': 1, ':is(li:focus-within > *)': 1},
  },
  account: {display: 'flex', alignItems: 'center', gap: 10, padding: 16, flexShrink: 0},

  // ---- query ----
  pane: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  top: {
    position: 'relative',
    zIndex: 3,
    flexShrink: 0,
    paddingInline: {default: 24, [PHONE]: 14},
    paddingTop: {default: 16, [PHONE]: 12},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: HAIR,
  },
  queryRow: {display: 'flex', alignItems: 'flex-start', gap: 10},
  field: {
    position: 'relative',
    flexGrow: 1,
    minWidth: 0,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    boxSizing: 'border-box',
    paddingBlock: 7,
    paddingInlineStart: 12,
    paddingInlineEnd: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 14,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'none', ':focus-within': '0 0 0 3px var(--color-accent-muted)'},
    transitionProperty: 'border-color, box-shadow',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
    cursor: 'text',
  },
  fieldIcon: {display: 'flex', color: QUIET, marginInlineEnd: 2},
  input: {
    flexGrow: 1,
    flexBasis: 120,
    minWidth: 90,
    height: 28,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    font: 'inherit',
    fontSize: {default: 14, [PHONE]: 16},
    color: 'inherit',
    backgroundColor: 'transparent',
    '::placeholder': {color: QUIET},
  },
  slash: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    maxWidth: '100%',
    height: 28,
    borderRadius: 8,
    backgroundColor: 'var(--trawl-chip)',
    cursor: 'default',
  },
  chipNot: {backgroundColor: 'var(--trawl-chip-not)', color: 'var(--trawl-not-text)'},
  chipPart: {
    height: 28,
    minWidth: 0,
    paddingBlock: 0,
    borderWidth: 0,
    font: 'inherit',
    fontSize: 13,
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  chipOp: {paddingInlineStart: 9, paddingInlineEnd: 5, borderStartStartRadius: 8, borderEndStartRadius: 8, color: QUIET, flexShrink: 0},
  chipOpNot: {color: 'var(--trawl-not-text)', fontWeight: 600},
  chipValue: {paddingInline: 3, fontWeight: 600},
  chipValueOnly: {paddingInlineStart: 9, borderStartStartRadius: 8, borderEndStartRadius: 8},
  chipX: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    paddingInline: 0,
    borderStartEndRadius: 8,
    borderEndEndRadius: 8,
    flexShrink: 0,
  },

  menu: {
    position: 'absolute',
    insetInlineStart: -1,
    top: 'calc(100% + 6px)',
    zIndex: 10,
    width: 'min(420px, 100%)',
    margin: 0,
    padding: 6,
    listStyle: 'none',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: HAIR,
    borderRadius: 14,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    cursor: 'default',
  },
  option: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, paddingInline: 10, borderRadius: 8, cursor: 'pointer'},
  optionOn: {backgroundColor: 'var(--color-accent-muted)'},
  optionIcon: {display: 'flex', color: QUIET},
  optionHint: {marginInlineStart: 'auto', color: QUIET, fontSize: 13, fontVariantNumeric: 'tabular-nums'},

  filters: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    paddingBlock: 10,
    marginInline: {default: 0, [PHONE]: -14},
    paddingInline: {default: 0, [PHONE]: 14},
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    scrollbarWidth: 'none',
  },
  filter: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInlineStart: 12,
    paddingInlineEnd: 9,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: HAIR,
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontSize: 13,
    whiteSpace: 'nowrap',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
    flexShrink: 0,
  },
  filterOn: {
    borderColor: 'var(--color-accent)',
    color: 'var(--color-text-accent)',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
  },
  filterList: {margin: 0, padding: 6, listStyle: 'none'},
  filterOption: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    minHeight: 36,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 8,
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  filterZero: {color: 'var(--color-text-disabled)'},
  face: (hue: string, size: number) => ({
    display: 'inline-grid',
    placeItems: 'center',
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    fontSize: size * 0.36,
    fontWeight: 650,
    letterSpacing: '0.01em',
    color: hue,
    backgroundColor: \`color-mix(in srgb, \${hue} 16%, var(--color-background-surface))\`,
  }),
  tick: {display: 'flex', width: 16, color: 'var(--color-accent)', flexShrink: 0},
  dot: (color: string) => ({width: 8, height: 8, borderRadius: 'var(--radius-full)', backgroundColor: color, flexShrink: 0}),

  // ---- month chart ----
  months: {display: 'flex', alignItems: 'stretch', touchAction: 'pan-y', userSelect: 'none', paddingTop: 2},
  month: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 5,
    paddingInline: 3,
    paddingTop: 6,
    paddingBottom: 8,
    borderWidth: 0,
    font: 'inherit',
    fontSize: 12,
    lineHeight: '14px',
    color: QUIET,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  monthIn: {color: 'var(--color-text-primary)', fontWeight: 600, boxShadow: 'inset 0 -2px 0 var(--color-accent)'},
  monthStack: {display: 'flex', flexDirection: 'column-reverse', gap: 2, height: 40, width: '100%', maxWidth: 40},
  monthUnit: (color: string) => ({height: 5, borderRadius: 2, backgroundColor: color, flexShrink: 0}),

  // ---- results ----
  resultsHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingInline: {default: 24, [PHONE]: 14},
  },
  resultsCount: {fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingBottom: 32},
  group: {
    paddingInline: {default: 24, [PHONE]: 14},
    paddingTop: 14,
    paddingBottom: 4,
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
    color: QUIET,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    paddingInline: {default: 24, [PHONE]: 14},
    paddingBlock: 11,
    borderWidth: 0,
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    boxShadow: 'inset 2px 0 0 var(--color-accent)',
  },
  rowTop: {display: 'flex', alignItems: 'center', gap: 8},
  rowMeta: {display: 'inline-flex', alignItems: 'center', gap: 5, color: QUIET, fontSize: 12, whiteSpace: 'nowrap'},
  rowDate: {marginInlineStart: 'auto', flexShrink: 0, color: QUIET, fontSize: 13, fontVariantNumeric: 'tabular-nums'},
  rowSubject: {display: 'block', fontWeight: 500, marginTop: 1},
  rowSnippet: {display: 'block', color: QUIET, fontSize: 13, lineHeight: '19px'},
  files: {display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7},
  file: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    height: 24,
    paddingInlineStart: 6,
    paddingInlineEnd: 9,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: HAIR,
    borderRadius: 7,
    fontSize: 12,
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
  },
  mark: {borderRadius: 3, paddingInline: 1, marginInline: -1, color: 'var(--trawl-mark-text)', backgroundColor: 'var(--trawl-mark)'},

  // ---- rescue ----
  empty: {display: 'grid', placeItems: 'center', padding: 24, minHeight: 340},
  rescue: {display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch', minWidth: 'min(360px, 80vw)'},

  // ---- preview ----
  preview: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  previewScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: 24},
  previewTop: {display: 'flex', gap: 8, alignItems: 'flex-start'},
  previewSubject: {flexGrow: 1, fontSize: 19, lineHeight: '26px', letterSpacing: '-0.015em', textWrap: 'pretty', overflowWrap: 'anywhere'},
  previewFrom: {display: 'flex', gap: 10, alignItems: 'center', marginTop: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: HAIR},
  previewName: {minWidth: 0, flexGrow: 1},
  previewSub: {color: QUIET, fontSize: 13, lineHeight: '18px'},
  previewBody: {paddingTop: 16, fontSize: 15, lineHeight: '24px'},
  para: {margin: 0, marginBottom: 14, textWrap: 'pretty'},
  tiles: {display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4},
  tile: {display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderWidth: 1, borderStyle: 'solid', borderColor: HAIR, borderRadius: 12},
  refine: {flexShrink: 0, paddingInline: 24, paddingBlock: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: HAIR},
  refineTitle: {fontSize: 13, fontWeight: 600, marginBottom: 8},
  refineRow: {display: 'flex', flexWrap: 'wrap', gap: 6},
  saveForm: {display: 'flex', flexDirection: 'column', gap: 12},
});

// ============= GLYPHS =============

/** A net: the arc of floats and the mesh under it. */
function TrawlMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g stroke="var(--color-on-accent)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5.5 9.5C8 7.6 11 7 14 7s6 .6 8.5 2.5L14 22z" strokeWidth="1.9" />
        <path d="M9.8 7.8 17 17.6M18.2 7.8 11 17.6" strokeWidth="1.3" opacity="0.75" />
      </g>
    </svg>
  );
}

const FILE_COLOR: Record<FileKind, string> = {
  pdf: 'var(--trawl-pdf)',
  sheet: 'var(--trawl-sheet)',
  image: 'var(--trawl-image)',
};

function FileGlyph({kind, size = 14}: {kind: FileKind; size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M3 2.5A1.5 1.5 0 0 1 4.5 1H9.5L13 4.5v9A1.5 1.5 0 0 1 11.5 15h-7A1.5 1.5 0 0 1 3 13.5z" fill={FILE_COLOR[kind]} opacity="0.22" />
      <g stroke={FILE_COLOR[kind]} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'pdf' && <path d="M5.5 7.5h5M5.5 10h5M5.5 12.5h3" />}
        {kind === 'sheet' && <path d="M5.2 7.3h5.6v5H5.2zM8 7.3v5M5.2 9.8h5.6" />}
        {kind === 'image' && <path d="M4.8 12.3l2.2-3 1.6 1.8 1-1.2 1.7 2.4M10 7.2h.01" />}
      </g>
    </svg>
  );
}

/** Initials on a tint of the person's own color, so senders scan apart. */
function Face({who, size}: {who: Person; size: number}) {
  const initials = who.name.split(' ').map(part => part[0]).join('').slice(0, 2);
  return (
    <span aria-hidden="true" {...stylex.props(s.face(who.hue, size))}>
      {initials}
    </span>
  );
}

function Marked({text, terms}: {text: string; terms: string[]}) {
  const live = terms.filter(Boolean);
  if (live.length === 0) return <>{text}</>;
  const pattern = new RegExp(\`(\${live.map(term => term.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&')).join('|')})\`, 'gi');
  return (
    <>
      {text.split(pattern).map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} {...stylex.props(s.mark)}>
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** The sentence with the first hit, or the first full sentence. */
function snippetOf(item: Mail, terms: string[]): string {
  const sentences = item.body.flatMap(text => text.match(/[^.?!]+[.?!]+(?=\\s|$)|[^.?!]+$/g) ?? []).map(text => text.trim());
  return sentences.find(text => countHits(text, terms) > 0) ?? sentences.find(text => text.length > 24) ?? item.body[0];
}

// ============= QUERY BAR =============

interface Suggestion {
  key: string;
  icon: typeof UserIcon;
  label: ReactNode;
  hint: string;
  chip?: Chip;
  draft?: string;
}

function suggest(draft: string, chips: Chip[]): Suggestion[] {
  const text = draft.trim().toLowerCase();
  const isNot = text.startsWith('-') && text.length > 1;
  const bare = isNot ? text.slice(1) : text;
  const [head, tail] = bare.includes(':') ? [bare.slice(0, bare.indexOf(':')), bare.slice(bare.indexOf(':') + 1).trim()] : ['', bare];
  const found = (chip: Chip) => plural(search([...chips, chip]).length, 'result');
  const option = (op: Exclude<Op, 'text'>, value: string, label: string): Suggestion => {
    const chip: Chip = {op, value, isNot: isNot || undefined};
    return {
      key: chipKey(chip),
      icon: OPS.find(entry => entry.op === op)?.icon ?? SearchIcon,
      label: (
        <>
          <span style={{color: 'var(--color-text-secondary)'}}>{isNot ? \`not \${op}\` : op}</span> {label}
        </>
      ),
      hint: found(chip),
      chip,
    };
  };
  const values: Record<Exclude<Op, 'text'>, Array<{id: string; name: string}>> = {
    from: PEOPLE,
    has: HAS,
    label: LABELS,
    in: FOLDERS,
    after: MONTHS.map(month => ({id: \`\${month.key}-01\`, name: monthTitle(month.key)})).reverse(),
    before: MONTHS.map(month => ({id: \`\${month.key}-01\`, name: monthTitle(month.key)})).reverse(),
  };
  const operator = OPS.find(entry => entry.op === head);
  if (operator) {
    return values[operator.op]
      .filter(entry => entry.name.toLowerCase().includes(tail))
      .slice(0, 6)
      .map(entry => option(operator.op, entry.id, entry.name));
  }
  const operators = OPS.filter(entry => entry.op.startsWith(bare)).map(
    (entry): Suggestion => ({key: entry.op, icon: entry.icon, label: \`\${entry.op}:\`, hint: entry.hint, draft: \`\${isNot ? '-' : ''}\${entry.op}:\`}),
  );
  if (!text) return operators;
  const people = PEOPLE.filter(entry => entry.name.toLowerCase().split(' ').some(part => part.startsWith(bare))).map(entry => option('from', entry.id, entry.name));
  const labels = LABELS.filter(entry => entry.name.toLowerCase().startsWith(bare)).map(entry => option('label', entry.id, entry.name));
  const plain: Chip = {op: 'text', value: bare, isNot: isNot || undefined};
  return [
    {key: 'text', icon: SearchIcon, label: isNot ? \`Without “\${bare}”\` : \`Containing “\${bare}”\`, hint: found(plain), chip: plain},
    ...people,
    ...labels,
    ...operators,
  ].slice(0, 7);
}

function QueryBar({
  chips,
  inputRef,
  onChips,
}: {
  chips: Chip[];
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChips: (chips: Chip[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const options = useMemo(() => suggest(draft, chips), [draft, chips]);

  const add = (chip: Chip) => {
    if (!chips.some(entry => chipKey(entry) === chipKey(chip))) onChips([...chips, chip]);
    setDraft('');
    setActive(0);
    setIsOpen(false);
  };
  const choose = (option: Suggestion | undefined) => {
    if (!option) {
      const chip = parseChip(draft);
      if (chip) add(chip);
    } else if (option.chip) add(option.chip);
    else {
      setDraft(option.draft ?? '');
      setActive(0);
      inputRef.current?.focus();
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActive(current => (current + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % Math.max(1, options.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (draft.trim() || isOpen) choose(options[active]);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    } else if (event.key === 'Backspace' && draft === '' && chips.length) {
      onChips(chips.slice(0, -1));
    }
  };

  return (
    <div {...stylex.props(s.field)} onClick={event => event.target === event.currentTarget && inputRef.current?.focus()}>
      <span {...stylex.props(s.fieldIcon)}>
        <Icon icon={SearchIcon} size="sm" color="inherit" />
      </span>
      {chips.map((chip, index) => {
        const text = valueText(chip);
        const isText = chip.op === 'text';
        const hasOp = !isText || chip.isNot;
        return (
          <span key={chipKey(chip)} {...stylex.props(s.chip, chip.isNot && s.chipNot)}>
            {hasOp && (
              <button
                type="button"
                title={chip.isNot ? 'Include instead' : 'Exclude instead'}
                aria-label={\`\${chip.isNot ? 'Include' : 'Exclude'} \${chip.op} \${text}\`}
                onClick={() => onChips(chips.map((entry, at) => (at === index ? {...entry, isNot: !entry.isNot || undefined} : entry)))}
                {...stylex.props(s.chipPart, s.chipOp, chip.isNot && s.chipOpNot)}>
                {chip.isNot ? \`not\${isText ? '' : \` \${chip.op}\`}\` : chip.op}
              </button>
            )}
            <button
              type="button"
              title="Edit"
              aria-label={\`Edit \${chip.op} \${text}\`}
              onClick={() => {
                onChips(chips.filter((_, at) => at !== index));
                setDraft(\`\${chip.isNot ? '-' : ''}\${isText ? '' : \`\${chip.op}:\`}\${isText ? chip.value : text.toLowerCase()}\`);
                setIsOpen(true);
                inputRef.current?.focus();
              }}
              {...stylex.props(s.chipPart, s.chipValue, !hasOp && s.chipValueOnly, s.clip)}>
              {text}
            </button>
            <button
              type="button"
              aria-label={\`Remove \${chip.op} \${text}\`}
              onClick={() => onChips(chips.filter((_, at) => at !== index))}
              {...stylex.props(s.chipPart, s.chipX)}>
              <Icon icon={XIcon} size="xsm" color="inherit" />
            </button>
          </span>
        );
      })}
      <input
        ref={inputRef}
        role="combobox"
        aria-label="Search mail"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen && options[active] ? \`\${listId}-\${active}\` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={chips.length ? 'Add a word or filter' : 'Search mail, or type from:'}
        value={draft}
        onChange={event => {
          setDraft(event.target.value);
          setActive(0);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={onKeyDown}
        {...stylex.props(s.input)}
      />
      {draft === '' && !isOpen && (
        <span {...stylex.props(s.slash)}>
          <Kbd keys="/" />
        </span>
      )}
      {isOpen && options.length > 0 && (
        <ul id={listId} role="listbox" aria-label="Suggestions" {...stylex.props(s.menu)}>
          {options.map((option, index) => (
            <li
              key={option.key}
              id={\`\${listId}-\${index}\`}
              role="option"
              aria-selected={index === active}
              onPointerDown={event => event.preventDefault()}
              onPointerMove={() => setActive(index)}
              onClick={() => choose(option)}
              {...stylex.props(s.option, index === active && s.optionOn)}>
              <span {...stylex.props(s.optionIcon)}>
                <Icon icon={option.icon} size="sm" color="inherit" />
              </span>
              <span {...stylex.props(s.clip)}>{option.label}</span>
              <span {...stylex.props(s.optionHint)}>{option.hint}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ============= FILTERS =============

function FilterMenu({
  op,
  title,
  options,
  chips,
  onChips,
}: {
  op: Exclude<Op, 'text' | 'after' | 'before'>;
  title: string;
  options: Array<{id: string; name: string; color?: string}>;
  chips: Chip[];
  onChips: (chips: Chip[]) => void;
}) {
  const mine = chips.filter(chip => chip.op === op && !chip.isNot);
  const others = chips.filter(chip => chip.op !== op || chip.isNot);
  const text = mine.length === 0 ? title : mine.length === 1 ? valueText(mine[0]).replace(/^./, char => char.toUpperCase()) : \`\${title}: \${mine.length}\`;
  return (
    <Popover
      label={title}
      padding={0}
      width={256}
      content={
        <ul {...stylex.props(s.filterList)}>
          {options.map(option => {
            const isOn = mine.some(chip => chip.value === option.id);
            const count = search([...others, {op, value: option.id}]).length;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={isOn}
                  onClick={() =>
                    onChips(
                      isOn
                        ? chips.filter(chip => !(chip.op === op && chip.value === option.id && !chip.isNot))
                        : [...chips.filter(chip => !(chip.op === op && chip.value === option.id)), {op, value: option.id}],
                    )
                  }
                  {...stylex.props(s.filterOption, count === 0 && !isOn && s.filterZero)}>
                  <span {...stylex.props(s.tick)}>{isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}</span>
                  {option.color && <span {...stylex.props(s.dot(option.color))} />}
                  <span {...stylex.props(s.clip)}>{option.name}</span>
                  <span {...stylex.props(s.optionHint)}>{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      }>
      {trigger => (
        <button type="button" {...trigger} {...stylex.props(s.filter, mine.length > 0 && s.filterOn)}>
          {text}
          <Icon icon={ChevronDownIcon} size="xsm" color="inherit" />
        </button>
      )}
    </Popover>
  );
}

/** One block per message, by month: colored when it matches, gray when not. */
function MonthChart({chips, onChips}: {chips: Chip[]; onChips: (chips: Chip[]) => void}) {
  const undated = chips.filter(chip => chip.op !== 'after' && chip.op !== 'before');
  const hits = search(undated);
  const after = chips.find(chip => chip.op === 'after')?.value ?? '';
  const before = chips.find(chip => chip.op === 'before')?.value ?? '9999';
  const [drag, setDrag] = useState<{from: number; to: number} | null>(null);
  const lit = (index: number) =>
    drag
      ? index >= Math.min(drag.from, drag.to) && index <= Math.max(drag.from, drag.to)
      : \`\${MONTHS[index].key}-01\` >= after && \`\${MONTHS[index].key}-01\` < before;
  const hasRange = after !== '' || before !== '9999';

  const apply = (from: number, to: number) => {
    const first = Math.min(from, to);
    const last = Math.max(from, to);
    const start = \`\${MONTHS[first].key}-01\`;
    const end = \`\${nextMonth(MONTHS[last].key)}-01\`;
    if (hasRange && first === last && after === start && before === end) {
      onChips(undated);
      return;
    }
    const next: Chip[] = [...undated];
    const at = next.findIndex(chip => chip.op === 'text');
    const range: Chip[] = [{op: 'after', value: start}];
    if (last < MONTHS.length - 1) range.push({op: 'before', value: end});
    next.splice(at === -1 ? next.length : at, 0, ...range);
    onChips(next);
  };

  return (
    <div role="group" aria-label="Messages by month" onPointerLeave={() => setDrag(null)} {...stylex.props(s.months)}>
      {MONTHS.map((month, index) => {
        const count = hits.filter(item => item.date.startsWith(month.key)).length;
        const total = MAIL.filter(item => item.folder !== 'spam' && item.date.startsWith(month.key)).length;
        const isIn = lit(index);
        return (
          <button
            key={month.key}
            type="button"
            aria-pressed={hasRange && isIn}
            aria-label={\`\${monthTitle(month.key)}, \${plural(count, 'message')}\`}
            onPointerDown={event => {
              event.currentTarget.releasePointerCapture?.(event.pointerId);
              setDrag({from: index, to: index});
            }}
            onPointerEnter={() => setDrag(current => current && {...current, to: index})}
            onPointerUp={() => {
              if (drag) apply(drag.from, index);
              setDrag(null);
            }}
            onClick={event => event.detail === 0 && apply(index, index)}
            {...stylex.props(s.month, (hasRange || drag) && isIn && s.monthIn)}>
            <span {...stylex.props(s.monthStack)}>
              {Array.from({length: Math.max(total, count)}, (_, unit) => (
                <span key={unit} {...stylex.props(s.monthUnit(unit >= count ? 'var(--trawl-rest)' : isIn ? 'var(--color-accent)' : 'var(--trawl-out)'))} />
              ))}
            </span>
            {month.label}
          </button>
        );
      })}
    </div>
  );
}

// ============= RESULTS =============

function ResultRow({item, terms, isOn, onOpen}: {item: Mail; terms: string[]; isOn: boolean; onOpen: () => void}) {
  const label = labelOf(item.label);
  return (
    <button type="button" id={\`trawl-\${item.id}\`} aria-current={isOn || undefined} onClick={onOpen} {...stylex.props(s.row, isOn && s.rowOn)}>
      <Face who={person(item.from)} size={32} />
      <span style={{minWidth: 0}}>
        <span {...stylex.props(s.rowTop)}>
          <span {...stylex.props(s.clip, s.strong)}>
            <Marked text={person(item.from).name} terms={terms} />
          </span>
          {label && (
            <span {...stylex.props(s.rowMeta)}>
              <span {...stylex.props(s.dot(label.color))} />
              {label.name}
            </span>
          )}
          <span {...stylex.props(s.rowDate)}>{shortDate(item.date)}</span>
        </span>
        <span {...stylex.props(s.rowSubject, s.clip)}>
          <Marked text={item.subject} terms={terms} />
        </span>
        <span {...stylex.props(s.rowSnippet, s.clip)}>
          <Marked text={snippetOf(item, terms)} terms={terms} />
        </span>
        {item.files.length > 0 && (
          <span {...stylex.props(s.files)}>
            {item.files.map(file => (
              <span key={file.name} {...stylex.props(s.file)}>
                <FileGlyph kind={file.kind} />
                <span {...stylex.props(s.clip)}>
                  <Marked text={file.name} terms={terms} />
                </span>
              </span>
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

function Preview({
  item,
  terms,
  chips,
  onClose,
  onAdd,
}: {
  item: Mail;
  terms: string[];
  chips: Chip[];
  onClose?: () => void;
  onAdd: (chip: Chip) => void;
}) {
  const from = person(item.from);
  const label = labelOf(item.label);
  const candidates: Array<{text: string; chip: Chip}> = [
    {text: \`Only from \${from.name.split(' ')[0]}\`, chip: {op: 'from', value: item.from}},
    ...(label ? [{text: \`Only \${label.name}\`, chip: {op: 'label' as const, value: label.id}}] : []),
    ...[...new Set(item.files.map(file => file.kind))].map(kind => ({
      text: kind === 'pdf' ? 'Only with a PDF' : kind === 'sheet' ? 'Only with a spreadsheet' : 'Only with an image',
      chip: {op: 'has' as const, value: kind},
    })),
    ...(label ? [{text: \`Hide \${label.name}\`, chip: {op: 'label' as const, value: label.id, isNot: true}}] : []),
  ];
  const shortcuts = candidates.filter(entry => !chips.some(chip => chip.op === entry.chip.op && chip.value === entry.chip.value));
  const hits = countHits([item.subject, ...item.body, ...item.files.map(file => file.name)].join(' '), terms);
  return (
    <div {...stylex.props(s.preview)}>
      <article key={item.id} {...stylex.props(s.previewScroll)}>
        <div {...stylex.props(s.previewTop)}>
          <Heading level={2} xstyle={s.previewSubject}>
            <Marked text={item.subject} terms={terms} />
          </Heading>
          {onClose && <IconButton label="Close preview" icon={<Icon icon={XIcon} />} variant="ghost" onClick={onClose} />}
        </div>
        <div {...stylex.props(s.previewFrom)}>
          <Face who={from} size={36} />
          <div {...stylex.props(s.previewName)}>
            <div {...stylex.props(s.strong)}>{from.name}</div>
            <div {...stylex.props(s.previewSub, s.clip)}>{from.address}</div>
          </div>
          <div {...stylex.props(s.previewSub)} style={{textAlign: 'end', whiteSpace: 'nowrap'}}>
            {shortDate(item.date)}
            <br />
            {item.time}
          </div>
        </div>
        <div {...stylex.props(s.previewBody)}>
          {item.body.map((text, index) => (
            <p key={index} {...stylex.props(s.para)}>
              <Marked text={text} terms={terms} />
            </p>
          ))}
        </div>
        {item.files.length > 0 && (
          <div {...stylex.props(s.tiles)}>
            {item.files.map(file => (
              <div key={file.name} {...stylex.props(s.tile)}>
                <FileGlyph kind={file.kind} size={28} />
                <div style={{minWidth: 0}}>
                  <div {...stylex.props(s.clip)}>
                    <Marked text={file.name} terms={terms} />
                  </div>
                  <div {...stylex.props(s.previewSub)}>{file.size}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
      {(shortcuts.length > 0 || hits > 0) && (
        <div {...stylex.props(s.refine)}>
          <div {...stylex.props(s.refineTitle)}>
            {shortcuts.length > 0 ? 'Narrow the search' : \`\${plural(hits, 'match', 'matches')} in this message\`}
          </div>
          <div {...stylex.props(s.refineRow)}>
            {shortcuts.map(entry => (
              <Button key={entry.text} label={entry.text} size="sm" onClick={() => onAdd(entry.chip)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function MailSearchBuilder() {
  const showToast = useToast();
  const hasPreview = useMediaQuery('(min-width: 1200px)');
  const hasRail = useMediaQuery('(min-width: 820px)');
  const inputRef = useRef<HTMLInputElement>(null);

  const [chips, setChips] = useState<Chip[]>(SAVED[0].chips);
  const [saved, setSaved] = useState(SAVED);
  const [activeId, setActiveId] = useState<string | null>('s1');
  const [sort, setSort] = useState<'best' | 'newest'>('best');
  const [openId, setOpenId] = useState('a1');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isRailOpen, setIsRailOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState('');

  const terms = useMemo(() => termsOf(chips), [chips]);
  const results = useMemo(() => search(chips), [chips]);
  const active = saved.find(entry => entry.id === activeId);
  const isEdited = active !== undefined && queryKey(active.chips) !== queryKey(chips);
  const isSaved = saved.some(entry => queryKey(entry.chips) === queryKey(chips));

  const groups = useMemo(() => {
    const byDate = [...results].sort((a, b) => b.date.localeCompare(a.date));
    const best =
      sort === 'best' && terms.length > 0 && results.length > 3
        ? [...byDate].sort((a, b) => relevance(b, terms) - relevance(a, terms)).slice(0, 2)
        : [];
    const list: Array<{title: string; items: Mail[]}> = best.length ? [{title: 'Best matches', items: best}] : [];
    byDate
      .filter(item => !best.includes(item))
      .forEach(item => {
        const title = monthTitle(item.date.slice(0, 7));
        const last = list[list.length - 1];
        if (last?.title === title) last.items.push(item);
        else list.push({title, items: [item]});
      });
    return list;
  }, [results, sort, terms]);
  const ordered = groups.flatMap(group => group.items);
  const open = ordered.find(item => item.id === openId) ?? ordered[0];

  const update = (next: Chip[]) => {
    setChips(next);
    if (next.length === 0) setActiveId(null);
  };
  const addChip = (chip: Chip) => {
    update([...chips.filter(entry => !(entry.op === chip.op && entry.value === chip.value)), chip]);
    setIsPreviewOpen(false);
  };
  const run = (entry: SavedSearch) => {
    setChips(entry.chips);
    setActiveId(entry.id);
    setIsRailOpen(false);
  };
  const save = () => {
    const title = name.trim();
    if (!title) return;
    const id = \`s\${saved.length + 1}-\${title.toLowerCase().replace(/\\W+/g, '-')}\`;
    setSaved([{id, name: title, chips}, ...saved]);
    setActiveId(id);
    setIsSaving(false);
    setName('');
    showToast({body: \`Saved “\${title}”\`, uniqueID: 'trawl-save'});
  };
  const removeSaved = (entry: SavedSearch) => {
    const before = saved;
    setSaved(saved.filter(item => item.id !== entry.id));
    if (activeId === entry.id) setActiveId(null);
    const dismiss = showToast({
      body: \`Removed “\${entry.name}”\`,
      uniqueID: 'trawl-remove',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          onClick={() => {
            setSaved(before);
            dismiss();
          }}
        />
      ),
    });
  };
  const step = (by: number) => {
    const next = ordered[(open ? ordered.indexOf(open) : -1) + by];
    if (!next) return;
    setOpenId(next.id);
    document.getElementById(\`trawl-\${next.id}\`)?.scrollIntoView({block: 'nearest'});
  };
  useHotkeys([
    {
      keys: '/',
      onPress: event => {
        event.preventDefault();
        inputRef.current?.focus();
      },
    },
    {keys: 'j', onPress: () => step(1)},
    {keys: 'k', onPress: () => step(-1)},
  ]);

  const rail = (
    <nav aria-label="Saved searches" {...stylex.props(s.rail, !hasRail && s.railInDrawer)}>
      {hasRail && (
        <div {...stylex.props(s.brand)}>
          <TrawlMark />
          <span {...stylex.props(s.brandName)}>Trawl</span>
        </div>
      )}
      {hasRail && <div {...stylex.props(s.railTitle)}>Saved searches</div>}
      <ul {...stylex.props(s.railList)}>
        {saved.map(entry => {
          const isOn = entry.id === activeId;
          return (
            <li key={entry.id} {...stylex.props(s.saved, isOn && s.savedOn)}>
              <button type="button" aria-current={isOn || undefined} onClick={() => run(entry)} {...stylex.props(s.savedButton)}>
                <span {...stylex.props(s.savedName, isOn && s.savedNameOn, s.clip)}>{entry.name}</span>
                <span {...stylex.props(s.savedQuery, s.clip)}>{isOn && isEdited ? 'Edited, not saved' : queryText(entry.chips)}</span>
              </button>
              <span {...stylex.props(s.savedCount)}>{search(entry.chips).length}</span>
              <span {...stylex.props(s.savedDelete)}>
                <IconButton label={\`Remove \${entry.name}\`} size="sm" variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => removeSaved(entry)} />
              </span>
            </li>
          );
        })}
      </ul>
      <div {...stylex.props(s.account)}>
        <Avatar name={ME} size={32} tooltip={false} />
        <div style={{minWidth: 0}}>
          <div {...stylex.props(s.strong)}>{ME}</div>
          <div {...stylex.props(s.previewSub, s.clip)}>priya@corvid.example</div>
        </div>
      </div>
    </nav>
  );

  const preview = open && (
    <Preview item={open} terms={terms} chips={chips} onClose={hasPreview ? undefined : () => setIsPreviewOpen(false)} onAdd={addChip} />
  );

  const rescues = results.length
    ? []
    : chips
        .map((chip, index) => ({chip, rest: chips.filter((_, at) => at !== index)}))
        .map(entry => ({...entry, count: search(entry.rest).length}))
        .filter(entry => entry.count > 0 && entry.rest.length > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);
  const withFiles = results.filter(item => item.files.length > 0).length;

  return (
    <div {...stylex.props(s.root)} style={TOKENS}>
      <Layout
        height="fill"
        padding={0}
        start={
          hasRail ? (
            <LayoutPanel width={248} padding={0} hasDivider isScrollable={false} label="Saved searches">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} label="Search">
            <div {...stylex.props(s.pane)}>
              <div {...stylex.props(s.top)}>
                <div {...stylex.props(s.queryRow)}>
                  <QueryBar chips={chips} inputRef={inputRef} onChips={update} />
                  {!hasRail && (
                    <IconButton
                      label="Saved searches"
                      size="lg"
                      style={{marginTop: 4}}
                      icon={<Icon icon={BookmarkIcon} />}
                      variant="ghost"
                      onClick={() => setIsRailOpen(true)}
                    />
                  )}
                </div>
                <div {...stylex.props(s.filters)}>
                  <FilterMenu op="from" title="From" options={PEOPLE} chips={chips} onChips={update} />
                  <FilterMenu op="has" title="Has" options={HAS} chips={chips} onChips={update} />
                  <FilterMenu op="label" title="Label" options={LABELS} chips={chips} onChips={update} />
                  <FilterMenu op="in" title="Folder" options={FOLDERS} chips={chips} onChips={update} />
                  <span {...stylex.props(s.grow)} />
                  {chips.length > 0 && <Button label="Clear" variant="ghost" size="sm" onClick={() => update([])} />}
                  {isEdited && active && !isSaved && (
                    <Button
                      label="Update"
                      size="sm"
                      onClick={() => {
                        setSaved(saved.map(entry => (entry.id === active.id ? {...entry, chips} : entry)));
                        showToast({body: \`Updated “\${active.name}”\`, uniqueID: 'trawl-save'});
                      }}
                    />
                  )}
                  {chips.length > 0 && !isSaved && (
                    <Popover
                      label="Save search"
                      isOpen={isSaving}
                      onOpenChange={setIsSaving}
                      alignment="end"
                      width={280}
                      content={
                        <div {...stylex.props(s.saveForm)}>
                          <TextInput label="Name" value={name} onChange={setName} onEnter={save} placeholder="Halden, last month" />
                          <Button label="Save search" variant="primary" isDisabled={name.trim() === ''} onClick={save} />
                        </div>
                      }>
                      <Button label="Save search" size="sm" variant="primary" />
                    </Popover>
                  )}
                </div>
                <MonthChart chips={chips} onChips={update} />
              </div>

              <div {...stylex.props(s.scroll)}>
                {results.length > 0 && (
                  <div {...stylex.props(s.resultsHead)}>
                    <span aria-live="polite" {...stylex.props(s.resultsCount)}>
                      {plural(results.length, 'message')}
                    </span>
                    {!chips.some(chip => chip.op === 'has') && withFiles > 0 && <span {...stylex.props(s.previewSub)}>{withFiles} with files</span>}
                    <span {...stylex.props(s.grow)} />
                    <SegmentedControl label="Order" size="sm" value={sort} onChange={value => setSort(value as 'best' | 'newest')}>
                      <SegmentedControlItem value="best" label="Best match" />
                      <SegmentedControlItem value="newest" label="Newest" />
                    </SegmentedControl>
                  </div>
                )}
                {groups.map(group => (
                  <section key={group.title} aria-label={group.title}>
                    <Heading level={3} xstyle={s.group}>
                      {group.title}
                    </Heading>
                    {group.items.map(item => (
                      <ResultRow
                        key={item.id}
                        item={item}
                        terms={terms}
                        isOn={hasPreview && open?.id === item.id}
                        onOpen={() => {
                          setOpenId(item.id);
                          if (!hasPreview) setIsPreviewOpen(true);
                        }}
                      />
                    ))}
                  </section>
                ))}
                {results.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      icon={<Icon icon={SearchIcon} size="lg" />}
                      title="No mail matches every filter"
                      description={rescues.length ? 'Remove one of these to see results.' : 'Start again with fewer filters.'}
                      actions={
                        <div {...stylex.props(s.rescue)}>
                          {rescues.map(entry => (
                            <Button
                              key={chipKey(entry.chip)}
                              width="100%"
                              label={\`Remove \${queryText([entry.chip])}, \${plural(entry.count, 'result')}\`}
                              onClick={() => update(entry.rest)}
                            />
                          ))}
                          <Button label="Clear all filters" variant="ghost" width="100%" onClick={() => update([])} />
                        </div>
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          hasPreview && preview ? (
            <LayoutPanel width={392} padding={0} hasDivider isScrollable={false} label="Message preview">
              {preview}
            </LayoutPanel>
          ) : undefined
        }
      />

      {!hasRail && (
        <Drawer isOpen={isRailOpen} onOpenChange={setIsRailOpen} side="start" width={300} padding={0} label="Saved searches">
          <div {...stylex.props(s.drawerFrame)}>
            <div {...stylex.props(s.drawerHead)}>
              <DrawerHeader title="Saved searches" onOpenChange={setIsRailOpen} />
            </div>
            {rail}
          </div>
        </Drawer>
      )}
      {!hasPreview && preview && (
        <Drawer isOpen={isPreviewOpen} onOpenChange={setIsPreviewOpen} side="end" width={420} padding={0} label="Message preview" experimental={{isFullWidthOnMobile: true}}>
          {preview}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};