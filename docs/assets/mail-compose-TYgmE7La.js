var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Email Compose Window — a floating composer over a live mailbox ("Kite").
 *
 * Frame: folder rail (LayoutPanel start, 216px) | message list (LayoutContent)
 * | compose window (640px, floats over the list, bottom end).
 *
 * Responsive contract:
 * - >=1000px: the window is docked bottom end and the list stays usable. It can
 *   minimize to a title bar or expand to a centered 860px window over a scrim.
 * - 700-999px: the folder rail moves into a Drawer behind the menu button.
 * - <700px: composing takes the whole screen, list rows become two lines, and
 *   minimize/expand give way to a single close control that saves the draft.
 * - Only the message list and the letter scroll. The recipient rows, format bar
 *   and send row stay put.
 *
 * Container policy: rows and hairlines. The compose window is the only raised
 * surface.
 *
 * Fixture policy: the day is fixed at Thu, Jul 2 2026, 10:42 AM. The one
 * uploading file advances on a fixed step, never at random.
 */

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Calendar, type ISODateString} from '@astryxdesign/core/Calendar';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  BoldIcon,
  CalendarClockIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  InboxIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  Maximize2Icon,
  MenuIcon,
  Minimize2Icon,
  MinusIcon,
  PaperclipIcon,
  PencilLineIcon,
  RemoveFormattingIcon,
  ReplyIcon,
  SearchIcon,
  SearchXIcon,
  SendIcon,
  StarIcon,
  StrikethroughIcon,
  TextQuoteIcon,
  Trash2Icon,
  UnderlineIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Tone = 'blue' | 'teal' | 'orange' | 'pink' | 'green' | 'purple' | 'cyan' | 'yellow';

interface Contact {
  id: string;
  name: string;
  email: string;
  kind: 'person' | 'group' | 'invalid';
  tone: Tone;
  members?: string[];
  /** For an address that will bounce: the contact it was probably meant to be. */
  suggestion?: string;
}

const HOME_DOMAIN = '@lumenlabs.io';
const person = (id: string, name: string, email: string, tone: Tone): Contact => ({
  id,
  name,
  email: email.includes('@') ? email : email + HOME_DOMAIN,
  kind: 'person',
  tone,
});

const CONTACTS: Contact[] = [
  person('priya', 'Priya Raman', 'priya.raman', 'teal'),
  person('sam', 'Sam Okafor', 'sam.okafor', 'orange'),
  person('noor', 'Noor Haddad', 'noor.haddad', 'pink'),
  person('felix', 'Felix Grant', 'felix.grant', 'green'),
  person('maya', 'Maya Lindqvist', 'maya.lindqvist', 'purple'),
  person('jordan', 'Jordan Hale', 'jordan.hale', 'cyan'),
  person('elena', 'Elena Sorel', 'elena@northwind.example', 'yellow'),
  person('tomas', 'Tomás Rey', 'tomas.rey@fieldnote.example', 'blue'),
  {id: 'design-crit', name: 'Design crit', email: 'design-crit' + HOME_DOMAIN, kind: 'group', tone: 'blue', members: ['noor', 'felix', 'maya', 'sam']},
  {id: 'launch-core', name: 'Launch core', email: 'launch-core' + HOME_DOMAIN, kind: 'group', tone: 'blue', members: ['priya', 'sam', 'jordan']},
];
const contact = (id: string) => CONTACTS.find(c => c.id === id)!;
const isOutside = (c: Contact) => c.kind === 'person' && !c.email.endsWith(HOME_DOMAIN);
const firstName = (name: string) => name.split(' ')[0];

interface FileItem {
  id: string;
  name: string;
  size: string;
  /** 0-100; anything below 100 is still uploading. */
  progress: number;
}

interface Draft {
  id: string;
  to: Contact[];
  cc: Contact[];
  bcc: Contact[];
  hasCc: boolean;
  hasBcc: boolean;
  subject: string;
  html: string;
  files: FileItem[];
}

const EMPTY_DRAFT: Omit<Draft, 'id'> = {to: [], cc: [], bcc: [], hasCc: false, hasBcc: false, subject: '', html: '', files: []};

const SEED_DRAFT: Draft = {
  ...EMPTY_DRAFT,
  id: 'draft-launch',
  to: [
    contact('priya'),
    contact('design-crit'),
    {id: 'typed-jordan', name: 'jordan.h@lumen', email: 'jordan.h@lumen', kind: 'invalid', tone: 'pink', suggestion: 'jordan'},
  ],
  subject: 'Q3 launch review: agenda and pre-reads',
  html: [
    '<p>Hi all,</p>',
    '<p>The agenda for Tuesday’s launch review is attached. Please read the metrics snapshot first so we can go straight to decisions. We have 45 minutes:</p>',
    '<ul><li><b>Activation numbers</b>, 10 minutes, Priya</li><li><b>Rollout gates</b>, 20 minutes, gate owners</li><li><b>Open risks</b>, 15 minutes, everyone</li></ul>',
    '<p>If you own a gate, come with one word: green, at risk, or blocked. Anything blocked needs an owner and a date before we leave the room.</p>',
    '<p>Thanks,<br>Dana</p>',
  ].join(''),
  files: [
    {id: 'f-agenda', name: 'launch-agenda.pdf', size: '248 KB', progress: 100},
    {id: 'f-metrics', name: 'metrics-snapshot.png', size: '1.1 MB', progress: 64},
  ],
};

const SECOND_DRAFT: Draft = {
  ...EMPTY_DRAFT,
  id: 'draft-elena',
  to: [contact('elena')],
  subject: 'Pilot renewal terms',
  html: '<p>Hi Elena,</p><p>Good talking yesterday. Here is where I think we landed on seats and support hours:</p>',
};

type LabelId = 'launch' | 'hiring' | 'vendors';
const LABELS: {id: LabelId; name: string; tone: Tone}[] = [
  {id: 'launch', name: 'Launch', tone: 'orange'},
  {id: 'hiring', name: 'Hiring', tone: 'purple'},
  {id: 'vendors', name: 'Vendors', tone: 'teal'},
];

interface Mail {
  id: string;
  from: string;
  tone: Tone;
  contactId?: string;
  subject: string;
  body: string;
  time: string;
  day: 'Today' | 'Yesterday' | 'Earlier this week';
  isUnread?: boolean;
  isStarred?: boolean;
  label?: LabelId;
}

const MAIL: Mail[] = [
  {id: 'm1', from: 'Priya Raman', tone: 'teal', contactId: 'priya', subject: 'Activation held at 41% after the change', body: 'Two full weeks in and week-one activation is steady at 41%, up from 33%. The gain is almost all from teams that import a project on day one. I will bring the split by plan on Tuesday.', time: '10:31 AM', day: 'Today', isUnread: true, label: 'launch'},
  {id: 'm2', from: 'Sam Okafor', tone: 'orange', contactId: 'sam', subject: 'Rollback drill passed', body: 'We rolled back the billing service in 4 minutes 10 seconds on the staging fleet. The only surprise was a stale feature flag, and that is fixed. Gate two is green from my side.', time: '10:04 AM', day: 'Today', isUnread: true, isStarred: true, label: 'launch'},
  {id: 'm3', from: 'Elena Sorel', tone: 'yellow', contactId: 'elena', subject: 'Re: Pilot renewal', body: 'Thanks for the call. If you can hold the seat price through December we can sign before the 15th. Could you put the support hours in writing?', time: '9:48 AM', day: 'Today', isUnread: true, label: 'vendors'},
  {id: 'm4', from: 'Noor Haddad', tone: 'pink', contactId: 'noor', subject: 'Empty states, third pass', body: 'I cut the illustration from the first-run screen and gave the space to the import button. New frames are in the launch file, page 6.', time: '9:15 AM', day: 'Today'},
  {id: 'm5', from: 'Felix Grant', tone: 'green', contactId: 'felix', subject: 'Onsite loop for the platform role', body: 'Four interviewers confirmed for Wednesday. We still need someone for the systems conversation at 2 PM. Can you take it?', time: '8:52 AM', day: 'Today', label: 'hiring'},
  {id: 'm6', from: 'Tomás Rey', tone: 'blue', contactId: 'tomas', subject: 'Invoice 2214', body: 'Attaching the June invoice again with the purchase order number added. Nothing else has changed.', time: '8:20 AM', day: 'Today', label: 'vendors'},
  {id: 'm7', from: 'Maya Lindqvist', tone: 'purple', contactId: 'maya', subject: 'Help center articles are ready to publish', body: 'All eleven articles are reviewed. I will publish them the moment the flag goes to 10%, so support has something to link to.', time: '7:58 AM', day: 'Today', label: 'launch'},
  {id: 'm8', from: 'Jordan Hale', tone: 'cyan', contactId: 'jordan', subject: 'Status page wording', body: 'Here is a shorter version of the maintenance notice. It says what stops working, for how long, and where to look for updates.', time: '6:12 PM', day: 'Yesterday', isUnread: true, label: 'launch'},
  {id: 'm9', from: 'Priya Raman', tone: 'teal', contactId: 'priya', subject: 'Dashboards for launch week', body: 'One page, five charts, refreshed every ten minutes. I pinned it in the launch channel.', time: '4:40 PM', day: 'Yesterday', isStarred: true, label: 'launch'},
  {id: 'm10', from: 'Sam Okafor', tone: 'orange', contactId: 'sam', subject: 'On-call swap next weekend', body: 'Could you cover Saturday the 11th? I can take your Sunday in return.', time: '3:05 PM', day: 'Yesterday'},
  {id: 'm11', from: 'Felix Grant', tone: 'green', contactId: 'felix', subject: 'Offer accepted', body: 'Ines signed this morning. She starts on August 3 and would like to meet the team before then.', time: '11:26 AM', day: 'Yesterday', isStarred: true, label: 'hiring'},
  {id: 'm12', from: 'Fieldnote Billing', tone: 'blue', contactId: 'tomas', subject: 'Your plan renews on July 20', body: 'Your team plan renews for 40 seats. You can change the number of seats until July 19.', time: '9:00 AM', day: 'Yesterday', label: 'vendors'},
  {id: 'm13', from: 'Noor Haddad', tone: 'pink', contactId: 'noor', subject: 'Notes from Monday’s crit', body: 'Three decisions and one open question. The open question is whether the setup checklist belongs in the sidebar.', time: 'Tue', day: 'Earlier this week'},
  {id: 'm14', from: 'Maya Lindqvist', tone: 'purple', contactId: 'maya', subject: 'Support staffing for launch week', body: 'We have two extra people from Tuesday to Friday. That covers a 30% rise in questions.', time: 'Tue', day: 'Earlier this week', label: 'launch'},
  {id: 'm15', from: 'Elena Sorel', tone: 'yellow', contactId: 'elena', subject: 'Usage numbers for the pilot', body: 'Could you send the June numbers before our Thursday call? Seats and weekly active is enough.', time: 'Mon', day: 'Earlier this week', label: 'vendors'},
  {id: 'm16', from: 'Jordan Hale', tone: 'cyan', contactId: 'jordan', subject: 'Release notes, first draft', body: 'I kept it to six items. If a customer would not notice the change, I left it out.', time: 'Mon', day: 'Earlier this week', label: 'launch'},
];

type FolderId = 'inbox' | 'drafts' | 'scheduled' | 'sent';
const FOLDERS: {id: FolderId; name: string; icon: IconType}[] = [
  {id: 'inbox', name: 'Inbox', icon: InboxIcon},
  {id: 'drafts', name: 'Drafts', icon: FileTextIcon},
  {id: 'scheduled', name: 'Scheduled', icon: CalendarClockIcon},
  {id: 'sent', name: 'Sent', icon: SendIcon},
];

const PRESETS = [
  {id: 'tomorrow', title: 'Tomorrow morning', date: '2026-07-03', time: '08:00'},
  {id: 'monday', title: 'Monday morning', date: '2026-07-06', time: '08:00'},
  {id: 'tuesday', title: 'Before the review', date: '2026-07-07', time: '07:30'},
];
const TODAY = '2026-07-02' as ISODateString;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatWhen(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':');
  const hour = Number(h);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return \`\${weekday}, \${MONTHS[m - 1]} \${d}, \${hour % 12 || 12}:\${min} \${hour < 12 ? 'AM' : 'PM'}\`;
}

const textOf = (html: string) =>
  html.replace(/<\\/(p|li|div)>|<br\\s*\\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\\s+/g, ' ').trim();
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const headcount = (list: Contact[]) => new Set(list.flatMap(c => c.members ?? [c.id])).size;

function describeRecipients(draft: Draft): string {
  const everyone = [...draft.to, ...draft.cc, ...draft.bcc];
  if (everyone.length === 0) return 'No recipients';
  const rest = headcount(everyone) - headcount(everyone.slice(0, 1));
  return rest > 0 ? \`\${everyone[0].name} and \${rest} more\` : everyone[0].name;
}

// ============= STYLES =============

const BRAND = 'var(--color-accent)';
const ON_BRAND = 'var(--color-on-accent)';
const BRAND_SOFT = 'var(--color-accent-muted)';
const PHONE = '@media (max-width: 699px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/**
 * Kite's ink, scoped to this page. Both schemes live here as custom properties
 * because the StyleX build step does not keep light-dark() inside rules.
 */
const theme = {
  '--color-accent': 'light-dark(#2A4BD0, #A3B5FF)',
  '--color-text-accent': 'light-dark(#2A4BD0, #A3B5FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0E1637)',
  '--color-accent-muted': 'light-dark(rgba(42, 75, 208, 0.09), rgba(163, 181, 255, 0.16))',
  '--kite-rail': 'light-dark(#F3F5FC, #17181D)',
  '--kite-bar': 'light-dark(#F3F5FC, #292B32)',
  '--kite-chip': 'light-dark(#ECEFF8, #32343D)',
  '--kite-window': 'light-dark(#FFFFFF, #202126)',
  '--kite-star': 'light-dark(#C98500, #F2C00B)',
  '--kite-send-hover': 'light-dark(rgba(255, 255, 255, 0.16), rgba(14, 22, 55, 0.12))',
  '--kite-send-rule': 'light-dark(rgba(255, 255, 255, 0.35), rgba(14, 22, 55, 0.3))',
  '--kite-lift': 'light-dark(rgba(18, 28, 72, 0.3), rgba(0, 0, 0, 0.75))',
} as CSSProperties;

/** Tags typed into the letter have no class names, so they are styled here. */
const LETTER_CSS = \`
.kite-letter * { font-size: inherit; line-height: inherit; }
.kite-letter p, .kite-letter ul, .kite-letter ol, .kite-letter blockquote { margin: 0 0 12px; }
.kite-letter ul { list-style: disc; padding-inline-start: 22px; }
.kite-letter ol { list-style: decimal; padding-inline-start: 22px; }
.kite-letter li { margin-block: 3px; }
.kite-letter li::marker { color: var(--color-text-secondary); }
.kite-letter b, .kite-letter strong { font-weight: 600; }
.kite-letter i, .kite-letter em { font-style: italic; }
.kite-letter a { color: var(--color-accent); text-decoration: underline; text-underline-offset: 2px; }
.kite-letter blockquote { padding-inline-start: 14px; color: var(--color-text-secondary); box-shadow: inset 2px 0 0 var(--color-border-emphasized); }
\`;

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem'},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  button: {
    appearance: 'none',
    borderWidth: 0,
    padding: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },

  // ---- folder rail ----
  rail: {display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box', padding: 12, gap: 2, backgroundColor: 'var(--kite-rail)'},
  railInDrawer: {height: 'auto', padding: 0, paddingTop: 4, backgroundColor: 'transparent'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, height: 36, paddingInline: 8, marginBottom: 10},
  mark: {width: 24, height: 24, flexShrink: 0},
  composeButton: {marginBottom: 14},
  railItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 34,
    paddingInline: 10,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontWeight: 500,
  },
  railItemOn: {backgroundColor: {default: BRAND_SOFT, ':hover': BRAND_SOFT}, color: 'var(--color-accent)', fontWeight: 600},
  count: {fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums'},
  railHeading: {marginTop: 18, marginBottom: 4, paddingInline: 10, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  labelDot: {width: 8, height: 8, marginInline: 4, borderRadius: 'var(--radius-full)', flexShrink: 0},
  account: {display: 'flex', alignItems: 'center', gap: 10, marginTop: 'auto', paddingInline: 8, paddingTop: 12},

  // ---- message list ----
  listPane: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  listHead: {display: 'flex', alignItems: 'center', gap: 12, height: 60, flexShrink: 0, boxSizing: 'border-box', paddingInline: {default: 20, [PHONE]: 12}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  search: {marginInlineStart: 'auto', width: 300, maxWidth: '55%'},
  listScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 72},
  day: {display: 'flex', alignItems: 'center', height: 36, paddingInline: {default: 24, [PHONE]: 16}, paddingTop: 6, fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)'},
  mailRow: {position: 'relative', display: 'flex', alignItems: 'center', gap: {default: 10, [PHONE]: 6}, height: {default: 40, [PHONE]: 'auto'}, paddingInlineStart: {default: 12, [PHONE]: 6}, paddingInlineEnd: {default: 28, [PHONE]: 14}, paddingBlock: {default: 0, [PHONE]: 10}, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  mailRowOpen: {backgroundColor: {default: BRAND_SOFT, ':hover': BRAND_SOFT}},
  unread: {flexShrink: 0, width: 7, height: 7, borderRadius: 'var(--radius-full)', backgroundColor: 'transparent'},
  unreadOn: {backgroundColor: 'var(--color-accent)'},
  mailButton: {
    flexGrow: 1,
    minWidth: 0,
    height: '100%',
    display: 'grid',
    alignItems: 'center',
    gridTemplateColumns: {default: '136px minmax(0, 1fr) auto 68px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 14,
    rowGap: 2,
    borderRadius: 'var(--radius-inner)',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  mailText: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: 2}, minWidth: 0},
  mailLabel: {display: {default: 'inline-flex', [PHONE]: 'none'}, alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  mailTime: {textAlign: 'end', whiteSpace: 'nowrap', fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  star: {flexShrink: 0, width: 28, height: 28, display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-inner)', color: 'var(--color-text-disabled)'},
  starOn: {color: 'var(--kite-star)'},
  mailBody: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12, paddingInlineStart: {default: 219, [PHONE]: 53}, paddingInlineEnd: 24, paddingTop: 6, paddingBottom: 16, backgroundColor: BRAND_SOFT},
  mailBodyText: {margin: 0, maxWidth: 520, lineHeight: '22px'},

  // ---- compose window ----
  scrim: {position: 'absolute', inset: 0, zIndex: 4, backgroundColor: 'var(--color-overlay)'},
  window: {
    position: 'absolute',
    zIndex: 5,
    insetInlineEnd: 20,
    bottom: 20,
    display: 'flex',
    flexDirection: 'column',
    width: 640,
    height: 'min(740px, calc(100dvh - 40px))',
    maxWidth: 'calc(100vw - 40px)',
    overflow: 'hidden',
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--kite-window)',
    boxShadow: '0 24px 64px -12px var(--kite-lift), 0 4px 12px var(--color-shadow)',
    animationName: {default: rise, [CALM]: 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  windowWide: {insetInlineEnd: 'calc(50% - 430px)', bottom: '5dvh', width: 860, height: '90dvh'},
  windowMin: {width: 340, height: 48},
  windowPhone: {inset: 0, width: '100%', height: '100%', maxWidth: 'none', borderWidth: 0, borderRadius: 0},
  titleBar: {display: 'flex', alignItems: 'center', gap: 4, height: 46, flexShrink: 0, paddingInlineStart: 18, paddingInlineEnd: 8, backgroundColor: 'var(--kite-bar)'},
  titleBarPhone: {height: 56, paddingInlineStart: 8, paddingInlineEnd: 12, backgroundColor: 'transparent'},
  saved: {flexShrink: 0, marginInlineEnd: 6, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  field: {position: 'relative', display: 'flex', alignItems: 'flex-start', gap: 8, flexShrink: 0, minHeight: 44, marginInline: 18, paddingBlock: 7, boxSizing: 'border-box', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  fieldBad: {borderBottomWidth: 0, paddingBottom: 2},
  fieldLabel: {width: 28, flexShrink: 0, lineHeight: '30px', fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  chips: {flexGrow: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center'},
  chipInput: {flexGrow: 1, flexBasis: 44, minWidth: 44, height: 28, padding: 0, paddingInlineStart: 3, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: {default: '0.875rem', [PHONE]: '1rem'}, '::placeholder': {color: 'var(--color-text-secondary)'}},
  ccLinks: {display: 'flex', gap: 2, flexShrink: 0},
  ccLink: {height: 30, paddingInline: 6, borderRadius: 6, fontSize: '0.8125rem', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},

  chip: {display: 'inline-flex', alignItems: 'center', height: 28, maxWidth: '100%', boxSizing: 'border-box', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--kite-chip)', color: 'var(--color-text-primary)', fontSize: '0.8125rem', fontWeight: 500},
  chipBad: {backgroundColor: 'var(--color-error-muted)', color: 'var(--color-text-error)'},
  chipFace: {marginInlineStart: 4, marginInlineEnd: 6, display: 'inline-flex'},
  chipGroup: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInlineStart: 9, borderRadius: 'var(--radius-full)', minWidth: 0, color: 'inherit', fontWeight: 500},
  chipCount: {paddingInline: 5, borderRadius: 'var(--radius-full)', backgroundColor: BRAND_SOFT, color: 'var(--color-accent)', fontSize: '0.6875rem', lineHeight: '16px', fontVariantNumeric: 'tabular-nums'},
  chipOutside: {marginInlineStart: 6, color: 'var(--color-text-warning)', fontSize: '0.75rem'},
  chipPad: {paddingInlineStart: 11},
  chipX: {display: 'grid', placeItems: 'center', width: 22, height: 22, marginInlineStart: 3, marginInlineEnd: 3, borderRadius: 'var(--radius-full)', color: 'inherit', opacity: {default: 0.65, ':hover': 1}, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'}},
  fix: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, marginInline: 18, paddingInlineStart: 36, paddingBottom: 9, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: '0.8125rem', lineHeight: '20px', color: 'var(--color-text-error)'},
  fixButton: {color: 'var(--color-accent)', fontWeight: 600, fontSize: '0.8125rem', textDecoration: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3, borderRadius: 4, outlineOffset: 2},

  matches: {position: 'absolute', top: 'calc(100% - 2px)', insetInlineStart: 30, zIndex: 3, width: 'min(360px, calc(100% - 30px))', padding: 6, boxSizing: 'border-box', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-high)'},
  match: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 44, paddingInline: 8, borderRadius: 'var(--radius-inner)', lineHeight: '17px'},
  matchOn: {backgroundColor: BRAND_SOFT},
  groupGlyph: {display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 'var(--radius-full)', flexShrink: 0, backgroundColor: BRAND_SOFT, color: 'var(--color-accent)'},
  small: {fontSize: '0.75rem', color: 'var(--color-text-secondary)'},

  subject: {flexGrow: 1, minWidth: 0, height: 30, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-heading)', fontSize: '1rem', fontWeight: 600, '::placeholder': {color: 'var(--color-text-secondary)', fontWeight: 500}},
  letterScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column'},
  letter: {position: 'relative', flexGrow: 1, minHeight: 96, paddingInline: 18, paddingTop: 16, outline: 'none', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '23px', overflowWrap: 'anywhere'},
  letterHint: {position: 'absolute', top: 16, insetInlineStart: 18, pointerEvents: 'none', color: 'var(--color-text-secondary)', fontSize: '0.9375rem', lineHeight: '23px'},

  files: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 8, paddingInline: 18, paddingBlock: 12, flexShrink: 0},
  file: {position: 'relative', display: 'flex', alignItems: 'center', gap: 12, height: 56, boxSizing: 'border-box', paddingInlineStart: 10, paddingInlineEnd: 6, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-element)', overflow: 'hidden'},
  fileGlyph: {width: 30, height: 36, flexShrink: 0},
  fileBar: {position: 'absolute', insetInline: 0, bottom: 0, height: 3, backgroundColor: BRAND_SOFT},
  fileFill: {height: '100%', backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: {default: '500ms', [CALM]: '0ms'}},
  wide: (percent: number) => ({width: \`\${percent}%\`}),
  fileMeta: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  dropping: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},

  formatBar: {display: 'flex', alignItems: 'center', justifyContent: {default: 'flex-start', [PHONE]: 'space-between'}, gap: {default: 2, [PHONE]: 0}, flexShrink: 0, marginInline: 12, paddingBlock: {default: 6, [PHONE]: 2}, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', overflowX: 'auto', scrollbarWidth: 'none'},
  tool: {display: 'grid', placeItems: 'center', width: {default: 30, [PHONE]: 32}, height: {default: 30, [PHONE]: 40}, flexShrink: 0, borderRadius: 'var(--radius-inner)', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  toolOn: {color: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, backgroundColor: {default: BRAND_SOFT, ':hover': BRAND_SOFT}},
  toolRule: {width: 1, height: 18, marginInline: {default: 5, [PHONE]: 2}, flexShrink: 0, backgroundColor: 'var(--color-border-emphasized)'},
  linkForm: {display: 'flex', alignItems: 'flex-end', gap: 8},

  foot: {display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, paddingInlineStart: 18, paddingInlineEnd: 12, paddingTop: 6, paddingBottom: 16},
  send: {display: 'inline-flex', height: 36, borderRadius: 'var(--radius-full)', overflow: 'hidden', backgroundColor: BRAND, color: ON_BRAND},
  sendMain: {height: 36, paddingInlineStart: 18, paddingInlineEnd: 14, fontWeight: 600, whiteSpace: 'nowrap', color: ON_BRAND, backgroundColor: {default: 'transparent', ':hover': 'var(--kite-send-hover)'}, outline: {default: 'none', ':focus-visible': \`2px solid \${ON_BRAND}\`}, outlineOffset: -5, borderRadius: 'var(--radius-full)'},
  sendMore: {display: 'grid', placeItems: 'center', width: 34, height: 36, color: ON_BRAND, backgroundColor: {default: 'transparent', ':hover': 'var(--kite-send-hover)'}, outline: {default: 'none', ':focus-visible': \`2px solid \${ON_BRAND}\`}, outlineOffset: -5, borderRadius: 'var(--radius-full)'},
  sendRule: {alignSelf: 'center', width: 1, height: 18, backgroundColor: 'var(--kite-send-rule)'},
  note: {minWidth: 0, paddingInlineStart: 6, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},

  // ---- schedule picker ----
  picker: {display: 'flex', flexDirection: 'column', gap: 2, padding: 6},
  pickerHead: {paddingInline: 10, paddingTop: 8, paddingBottom: 6, fontSize: '0.8125rem', fontWeight: 600},
  preset: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, width: '100%', height: 38, paddingInline: 10, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  pickerRule: {height: 1, marginBlock: 4, marginInline: 10, backgroundColor: 'var(--color-border)'},
  custom: {display: 'flex', flexDirection: 'column', gap: 12, padding: 14},
  customHead: {display: 'flex', alignItems: 'center', gap: 6, marginInlineStart: -6, fontWeight: 600},
});

const toneVars = (tone: Tone) =>
  ({'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`}) as CSSProperties;

// ============= PIECES =============

function KiteMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M13 1.5 22 10 9 17 4.5 6.5z" style={{fill: BRAND}} />
      <path d="M13 1.5 9 17 4.5 6.5z" style={{fill: 'light-dark(#7F97F2, #DDE4FF)'}} />
      <path d="M9 17c-1 3-3 1.6-3.6 3.4-.3.9-1.2 1.6-2.4 1.6" fill="none" strokeWidth="1.6" strokeLinecap="round" style={{stroke: BRAND}} />
    </svg>
  );
}

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.button, xstyle)} />;
}

function RecipientChip({who, onRemove, onExpand}: {who: Contact; onRemove: () => void; onExpand: () => void}) {
  return (
    <span title={who.email} {...stylex.props(s.chip, who.kind === 'invalid' && s.chipBad)}>
      {who.kind === 'group' ? (
        <Tap xstyle={s.chipGroup} onClick={onExpand} title={\`Show the \${who.members?.length} people in \${who.name}\`}>
          <Icon icon={UsersIcon} size="xsm" color="accent" />
          <span {...stylex.props(s.truncate)}>{who.name}</span>
          <span {...stylex.props(s.chipCount)}>{who.members?.length}</span>
        </Tap>
      ) : who.kind === 'person' ? (
        <>
          <span {...stylex.props(s.chipFace)}>
            <Avatar name={who.name} size={20} alt="" style={toneVars(who.tone)} />
          </span>
          <span {...stylex.props(s.truncate)}>{who.name}</span>
          {isOutside(who) && <span {...stylex.props(s.chipOutside)}>External</span>}
        </>
      ) : (
        <span {...stylex.props(s.truncate, s.chipPad)}>{who.email}</span>
      )}
      <Tap xstyle={s.chipX} aria-label={\`Remove \${who.name}\`} onClick={onRemove}>
        <Icon icon={XIcon} size="xsm" color="inherit" />
      </Tap>
    </span>
  );
}

function RecipientField({
  label,
  value,
  taken,
  onChange,
  trailing,
  isBad,
}: {
  label: string;
  value: Contact[];
  taken: Contact[];
  onChange: (next: Contact[]) => void;
  trailing?: ReactNode;
  isBad?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return CONTACTS.filter(c => !taken.some(t => t.id === c.id) && \`\${c.name} \${c.email}\`.toLowerCase().includes(q)).slice(0, 5);
  }, [query, taken]);
  const isOpen = isFocused && matches.length > 0;

  const add = (who: Contact) => {
    onChange([...value, who]);
    setQuery('');
    setActive(0);
    input.current?.focus();
  };
  const commit = () => {
    const text = query.trim().replace(/[,;]$/, '');
    if (!text) return;
    if (matches[active] && !text.includes('@')) return add(matches[active]);
    const known = CONTACTS.find(c => c.email === text.toLowerCase());
    const isValid = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(text);
    add(known ?? {id: \`typed-\${text}\`, name: text, email: text, kind: isValid ? 'person' : 'invalid', tone: 'cyan'});
  };
  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!isOpen) return;
      event.preventDefault();
      setActive(i => (i + (event.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
    } else if ((event.key === 'Enter' && !event.metaKey && !event.ctrlKey) || event.key === ',' || event.key === ';') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Backspace' && query === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    } else if (event.key === 'Escape' && query) {
      event.stopPropagation();
      setQuery('');
    }
  };

  return (
    <div {...stylex.props(s.field, isBad && s.fieldBad)}>
      <span id={\`\${listId}-label\`} {...stylex.props(s.fieldLabel)}>{label}</span>
      <div {...stylex.props(s.chips)}>
        {value.map(who => (
          <RecipientChip
            key={who.id}
            who={who}
            onRemove={() => onChange(value.filter(c => c.id !== who.id))}
            onExpand={() => {
              const people = (who.members ?? []).map(contact).filter(c => !taken.some(t => t.id === c.id));
              onChange(value.flatMap(c => (c.id === who.id ? people : [c])));
            }}
          />
        ))}
        <input
          ref={input}
          role="combobox"
          aria-labelledby={\`\${listId}-label\`}
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-activedescendant={isOpen ? \`\${listId}-\${active}\` : undefined}
          autoComplete="off"
          value={query}
          placeholder={value.length === 0 ? 'Name or email' : ''}
          onChange={event => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            if (query.includes('@')) commit();
          }}
          {...stylex.props(s.chipInput)}
        />
      </div>
      {trailing}
      {isOpen && (
        <div id={listId} role="listbox" aria-label="People and groups" {...stylex.props(s.matches)}>
          {matches.map((who, i) => (
            <div
              key={who.id}
              id={\`\${listId}-\${i}\`}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => setActive(i)}
              onPointerDown={event => {
                event.preventDefault();
                add(who);
              }}
              {...stylex.props(s.match, i === active && s.matchOn)}>
              {who.kind === 'group' ? (
                <span {...stylex.props(s.groupGlyph)}><Icon icon={UsersIcon} size="sm" color="inherit" /></span>
              ) : (
                <Avatar name={who.name} size="sm" alt="" style={toneVars(who.tone)} />
              )}
              <span {...stylex.props(s.grow)}>
                <div {...stylex.props(s.truncate, s.strong)}>{who.name}</div>
                <div {...stylex.props(s.truncate, s.small)}>{who.kind === 'group' ? \`\${who.members?.length} people\` : who.email}</div>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** One line under the row that holds the bad address, with a one-click repair. */
function AddressFixes({list, onSwap}: {list: Contact[]; onSwap: (bad: Contact) => void}) {
  const broken = list.filter(c => c.kind === 'invalid');
  if (broken.length === 0) return null;
  return (
    <div role="alert" {...stylex.props(s.fix)}>
      {broken.map(bad => (
        <span key={bad.id}>
          {bad.email} is not a complete address.{' '}
          {bad.suggestion && <Tap xstyle={s.fixButton} onClick={() => onSwap(bad)}>Use {contact(bad.suggestion).email}</Tap>}
        </span>
      ))}
    </div>
  );
}

/** Uncontrolled: React sets the first markup, then the browser owns it. */
const Letter = memo(function Letter({html, onInput}: {html: string; onInput: (html: string) => void}) {
  const [first] = useState(html);
  const [isEmpty, setIsEmpty] = useState(textOf(html) === '');
  return (
    <div style={{position: 'relative', display: 'flex', flexGrow: 1}}>
      {isEmpty && <span {...stylex.props(s.letterHint)}>Write your message</span>}
      <LetterSurface
        html={first}
        onInput={next => {
          setIsEmpty(textOf(next) === '' && !next.includes('<li>'));
          onInput(next);
        }}
      />
    </div>
  );
}, () => true);

const LetterSurface = memo(function LetterSurface({html, onInput}: {html: string; onInput: (html: string) => void}) {
  const {className, style} = stylex.props(s.letter);
  return (
    <div
      role="textbox"
      aria-multiline="true"
      aria-label="Message"
      contentEditable
      suppressContentEditableWarning
      className={\`kite-letter \${className}\`}
      style={style}
      dangerouslySetInnerHTML={{__html: html}}
      onInput={event => onInput(event.currentTarget.innerHTML)}
    />
  );
}, () => true);

type Command = 'bold' | 'italic' | 'underline' | 'strikeThrough' | 'insertUnorderedList' | 'insertOrderedList';
const MARKS: {command: Command; label: string; icon: IconType}[] = [
  {command: 'bold', label: 'Bold', icon: BoldIcon},
  {command: 'italic', label: 'Italic', icon: ItalicIcon},
  {command: 'underline', label: 'Underline', icon: UnderlineIcon},
  {command: 'strikeThrough', label: 'Strikethrough', icon: StrikethroughIcon},
];
const LISTS: typeof MARKS = [
  {command: 'insertUnorderedList', label: 'Bulleted list', icon: ListIcon},
  {command: 'insertOrderedList', label: 'Numbered list', icon: ListOrderedIcon},
];

function FormatBar({root}: {root: React.RefObject<HTMLElement | null>}) {
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [isLinking, setIsLinking] = useState(false);
  const [url, setUrl] = useState('');
  const range = useRef<Range | null>(null);
  const surface = useCallback(() => root.current?.querySelector<HTMLElement>('.kite-letter') ?? null, [root]);

  useEffect(() => {
    const read = () => {
      const selection = document.getSelection();
      const el = surface();
      if (!selection?.rangeCount || !el?.contains(selection.anchorNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      const next: Record<string, boolean> = {};
      for (const {command} of [...MARKS, ...LISTS]) next[command] = document.queryCommandState(command);
      next.quote = Boolean(selection.anchorNode?.parentElement?.closest('blockquote'));
      setOn(next);
    };
    document.addEventListener('selectionchange', read);
    return () => document.removeEventListener('selectionchange', read);
  }, [surface]);

  const run = (command: string, argument?: string) => {
    const el = surface();
    if (!el) return;
    el.focus();
    const selection = document.getSelection();
    if (range.current && selection) {
      selection.removeAllRanges();
      selection.addRange(range.current);
    }
    document.execCommand(command, false, argument);
  };
  const tool = (key: string, label: string, icon: IconType, act: () => void) => (
    <Tap
      key={key}
      xstyle={[s.tool, on[key] && s.toolOn]}
      aria-label={label}
      title={label}
      aria-pressed={Boolean(on[key])}
      onMouseDown={event => event.preventDefault()}
      onClick={act}>
      <Icon icon={icon} size="sm" color="inherit" />
    </Tap>
  );

  return (
    <div role="toolbar" aria-label="Formatting" {...stylex.props(s.formatBar)}>
      {MARKS.map(m => tool(m.command, m.label, m.icon, () => run(m.command)))}
      <span {...stylex.props(s.toolRule)} />
      {LISTS.map(m => tool(m.command, m.label, m.icon, () => run(m.command)))}
      {tool('quote', 'Quote', TextQuoteIcon, () => run('formatBlock', on.quote ? 'p' : 'blockquote'))}
      <span {...stylex.props(s.toolRule)} />
      <Popover
        label="Add a link"
        placement="above"
        width={320}
        isOpen={isLinking}
        onOpenChange={setIsLinking}
        content={
          <form
            {...stylex.props(s.linkForm)}
            onSubmit={event => {
              event.preventDefault();
              const href = /^https?:/.test(url) ? url : \`https://\${url}\`;
              if (!url.trim()) return;
              if (range.current?.collapsed) run('insertHTML', \`<a href="\${escapeHtml(href).replace(/"/g, '')}">\${escapeHtml(url)}</a>\`);
              else run('createLink', href);
              setUrl('');
              setIsLinking(false);
            }}>
            <div {...stylex.props(s.grow)}>
              <TextInput label="Link address" value={url} onChange={setUrl} placeholder="lumenlabs.io/launch" hasAutoFocus />
            </div>
            <Button label="Add" type="submit" variant="primary" isDisabled={!url.trim()} />
          </form>
        }>
        <Tap xstyle={s.tool} aria-label="Add a link" title="Add a link" onMouseDown={event => event.preventDefault()}>
          <Icon icon={LinkIcon} size="sm" color="inherit" />
        </Tap>
      </Popover>
      {tool('clear', 'Clear formatting', RemoveFormattingIcon, () => run('removeFormat'))}
    </div>
  );
}

function FileGlyph({name}: {name: string}) {
  const isImage = /\\.(png|jpe?g|gif|webp|heic)$/i.test(name);
  const tint = isImage ? 'light-dark(#0C7F72, #63D2C2)' : 'light-dark(#C2412D, #FF9C8A)';
  return (
    <svg viewBox="0 0 30 36" aria-hidden="true" {...stylex.props(s.fileGlyph)}>
      <path d="M4 1h15l10 10v21a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" style={{fill: tint}} opacity="0.16" />
      <path d="M19 1v7a3 3 0 0 0 3 3h7z" style={{fill: tint}} opacity="0.6" />
      {isImage ? (
        <path d="M6 28v-6h3.6v6zM12 28V17h3.6v11zM18 28v-8.5h3.6V28z" style={{fill: tint}} />
      ) : (
        <path d="M7 18h16M7 23h16M7 28h9" strokeWidth="2" strokeLinecap="round" style={{stroke: tint}} />
      )}
    </svg>
  );
}

function FileTile({file, onRemove}: {file: FileItem; onRemove: () => void}) {
  const isUploading = file.progress < 100;
  const extension = file.name.split('.').pop()?.toUpperCase();
  return (
    <div {...stylex.props(s.file)}>
      <FileGlyph name={file.name} />
      <div {...stylex.props(s.grow)}>
        <div {...stylex.props(s.truncate)} style={{fontWeight: 500}}>{file.name}</div>
        <div {...stylex.props(s.fileMeta)}>{isUploading ? \`Uploading, \${file.progress}% of \${file.size}\` : \`\${extension}, \${file.size}\`}</div>
      </div>
      <IconButton label={isUploading ? \`Cancel upload of \${file.name}\` : \`Remove \${file.name}\`} icon={<Icon icon={XIcon} size="sm" />} variant="ghost" size="sm" onClick={onRemove} />
      {isUploading && (
        <div role="progressbar" aria-label={\`Uploading \${file.name}\`} aria-valuenow={file.progress} aria-valuemin={0} aria-valuemax={100} {...stylex.props(s.fileBar)}>
          <div {...stylex.props(s.fileFill, s.wide(file.progress))} />
        </div>
      )}
    </div>
  );
}

function SchedulePicker({onPick}: {onPick: (when: string) => void}) {
  const [isCustom, setIsCustom] = useState(false);
  const [date, setDate] = useState('2026-07-06' as ISODateString);
  const [time, setTime] = useState<ISOTimeString | undefined>('09:00' as ISOTimeString);
  if (!isCustom) {
    return (
      <div {...stylex.props(s.picker)}>
        <div {...stylex.props(s.pickerHead)}>Send later</div>
        {PRESETS.map(p => (
          <Tap key={p.id} xstyle={s.preset} onClick={() => onPick(formatWhen(p.date, p.time))}>
            {p.title}
            <span {...stylex.props(s.small)}>{formatWhen(p.date, p.time)}</span>
          </Tap>
        ))}
        <div {...stylex.props(s.pickerRule)} />
        <Tap xstyle={s.preset} onClick={() => setIsCustom(true)}>
          Pick a date and time
          <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
        </Tap>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.custom)}>
      <div {...stylex.props(s.customHead)}>
        <IconButton label="Back to suggestions" icon={<Icon icon={ChevronLeftIcon} size="sm" />} variant="ghost" size="sm" onClick={() => setIsCustom(false)} />
        Pick a date and time
      </div>
      <Calendar value={date} min={TODAY} focusDate={date} onChange={setDate} />
      <TimeInput label="Time" value={time} onChange={setTime} increment={15} />
      <Button label={time ? \`Schedule for \${formatWhen(date, time)}\` : 'Choose a time'} variant="primary" isDisabled={!time} onClick={() => time && onPick(formatWhen(date, time))} />
    </div>
  );
}

// ============= COMPOSE WINDOW =============

type WindowMode = 'docked' | 'wide' | 'min';

function ComposeWindow({
  draft,
  mode,
  isPhone,
  savedLabel,
  onMode,
  onPatch,
  onClose,
  onDiscard,
  onSend,
  onSchedule,
}: {
  draft: Draft;
  mode: WindowMode;
  isPhone: boolean;
  savedLabel: string;
  onMode: (mode: WindowMode) => void;
  onPatch: (patch: Partial<Draft>) => void;
  onClose: () => void;
  onDiscard: () => void;
  onSend: () => void;
  onSchedule: (when: string) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const [ask, setAsk] = useState<'discard' | 'subject' | null>(null);

  const everyone = [...draft.to, ...draft.cc, ...draft.bcc];
  const broken = everyone.filter(c => c.kind === 'invalid');
  const outside = everyone.filter(isOutside);
  const isUploading = draft.files.some(f => f.progress < 100);
  const isMin = mode === 'min' && !isPhone;
  const isBlank = everyone.length === 0 && draft.subject === '' && textOf(draft.html) === '' && draft.files.length === 0;

  useEffect(() => {
    if (isWaiting && !isUploading) {
      setIsWaiting(false);
      onSend();
    }
  }, [isWaiting, isUploading, onSend]);

  const canSend = everyone.length > 0 && broken.length === 0;
  const send = (isConfirmed = false) => {
    if (!canSend) return;
    if (!isConfirmed && draft.subject.trim() === '') return setAsk('subject');
    if (isUploading) return setIsWaiting(true);
    onSend();
  };
  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const added = Array.from(list).map((file, i) => ({
      id: \`\${file.name}-\${draft.files.length + i}\`,
      name: file.name,
      size: file.size > 1_048_576 ? \`\${(file.size / 1_048_576).toFixed(1)} MB\` : \`\${Math.max(1, Math.round(file.size / 1024))} KB\`,
      progress: 12,
    }));
    onPatch({files: [...draft.files, ...added]});
  };
  const swap = (bad: Contact) => {
    const good = contact(bad.suggestion!);
    const fix = (list: Contact[]) => list.map(c => (c.id === bad.id ? good : c));
    onPatch({to: fix(draft.to), cc: fix(draft.cc), bcc: fix(draft.bcc)});
  };

  const note = broken.length
    ? broken.length === 1 ? '1 address needs fixing' : \`\${broken.length} addresses need fixing\`
    : everyone.length === 0
      ? 'Add a recipient to send'
      : isWaiting
        ? 'Sends when the upload finishes'
        : outside.length
          ? \`\${outside.length} outside Lumen Labs\`
          : \`To \${headcount(everyone)} \${headcount(everyone) === 1 ? 'person' : 'people'}\`;

  const title = draft.subject.trim() || 'New message';

  return (
    <section
      ref={root}
      aria-label={\`Compose: \${title}\`}
      onKeyDown={event => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          send();
        }
      }}
      onDragOver={event => {
        event.preventDefault();
        setIsDropping(true);
      }}
      onDragLeave={() => setIsDropping(false)}
      onDrop={event => {
        event.preventDefault();
        setIsDropping(false);
        addFiles(event.dataTransfer.files);
      }}
      {...stylex.props(s.window, mode === 'wide' && s.windowWide, isMin && s.windowMin, isPhone && s.windowPhone)}>
      <header {...stylex.props(s.titleBar, isPhone && s.titleBarPhone)}>
        {isPhone && <IconButton label="Save and close" icon={<Icon icon={XIcon} />} variant="ghost" size="lg" onClick={onClose} />}
        <div {...stylex.props(s.grow)}>
          <Heading level={2} maxLines={1} style={{fontSize: '0.875rem', lineHeight: '20px'}}>
            {isMin ? title : 'New message'}
          </Heading>
        </div>
        {!isMin && <span aria-live="polite" {...stylex.props(s.saved)}>{savedLabel}</span>}
        {!isPhone && (
          <>
            <IconButton label={isMin ? 'Restore' : 'Minimize'} tooltip={isMin ? 'Restore' : 'Minimize'} icon={<Icon icon={isMin ? ChevronDownIcon : MinusIcon} size="sm" style={isMin ? {transform: 'rotate(180deg)'} : undefined} />} variant="ghost" size="sm" onClick={() => onMode(isMin ? 'docked' : 'min')} />
            {!isMin && <IconButton label={mode === 'wide' ? 'Dock' : 'Expand'} tooltip={mode === 'wide' ? 'Dock' : 'Expand'} icon={<Icon icon={mode === 'wide' ? Minimize2Icon : Maximize2Icon} size="sm" />} variant="ghost" size="sm" onClick={() => onMode(mode === 'wide' ? 'docked' : 'wide')} />}
            <IconButton label="Save and close" tooltip="Save and close" icon={<Icon icon={XIcon} size="sm" />} variant="ghost" size="sm" onClick={onClose} />
          </>
        )}
      </header>

      <div style={{display: isMin ? 'none' : 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0}}>
        <RecipientField
          label="To"
          value={draft.to}
          taken={everyone}
          isBad={broken.some(b => draft.to.includes(b))}
          onChange={to => onPatch({to})}
          trailing={
            <span {...stylex.props(s.ccLinks)}>
              {!draft.hasCc && <Tap xstyle={s.ccLink} onClick={() => onPatch({hasCc: true})}>Cc</Tap>}
              {!draft.hasBcc && <Tap xstyle={s.ccLink} onClick={() => onPatch({hasBcc: true})}>Bcc</Tap>}
            </span>
          }
        />
        <AddressFixes list={draft.to} onSwap={swap} />
        {draft.hasCc && <RecipientField label="Cc" value={draft.cc} taken={everyone} isBad={broken.some(b => draft.cc.includes(b))} onChange={cc => onPatch({cc})} />}
        <AddressFixes list={draft.cc} onSwap={swap} />
        {draft.hasBcc && <RecipientField label="Bcc" value={draft.bcc} taken={everyone} isBad={broken.some(b => draft.bcc.includes(b))} onChange={bcc => onPatch({bcc})} />}
        <AddressFixes list={draft.bcc} onSwap={swap} />
        <div {...stylex.props(s.field)}>
          <input aria-label="Subject" placeholder="Subject" value={draft.subject} onChange={event => onPatch({subject: event.target.value})} {...stylex.props(s.subject)} />
        </div>

        <div {...stylex.props(s.letterScroll, isDropping && s.dropping)}>
          <Letter html={draft.html} onInput={html => onPatch({html})} />
          {draft.files.length > 0 && (
            <div {...stylex.props(s.files)}>
              {draft.files.map(file => (
                <FileTile key={file.id} file={file} onRemove={() => onPatch({files: draft.files.filter(f => f.id !== file.id)})} />
              ))}
            </div>
          )}
        </div>

        <FormatBar root={root} />
        <footer {...stylex.props(s.foot)}>
          <div {...stylex.props(s.send)} style={canSend ? undefined : {opacity: 0.45}}>
            <Tap xstyle={s.sendMain} aria-disabled={!canSend} title="Send (⌘ Enter)" onClick={() => (isWaiting ? setIsWaiting(false) : send())}>
              {isWaiting ? 'Cancel send' : 'Send'}
            </Tap>
            <span {...stylex.props(s.sendRule)} />
            <Popover
              label="Send later"
              placement="above"
              padding={0}
              width={312}
              isEnabled={canSend}
              isOpen={isScheduling}
              onOpenChange={setIsScheduling}
              content={
                <SchedulePicker
                  onPick={when => {
                    setIsScheduling(false);
                    onSchedule(when);
                  }}
                />
              }>
              <Tap xstyle={s.sendMore} aria-label="Send later" title="Send later">
                <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
              </Tap>
            </Popover>
          </div>
          <span aria-live="polite" {...stylex.props(s.note, s.truncate, s.grow)}>{note}</span>
          <input ref={picker} type="file" multiple hidden onChange={event => { addFiles(event.target.files); event.target.value = ''; }} />
          <IconButton label="Attach files" tooltip="Attach files" icon={<Icon icon={PaperclipIcon} size="sm" />} variant="ghost" onClick={() => picker.current?.click()} />
          <IconButton label="Discard draft" tooltip="Discard draft" icon={<Icon icon={Trash2Icon} size="sm" />} variant="ghost" onClick={() => (isBlank ? onDiscard() : setAsk('discard'))} />
        </footer>
      </div>

      <AlertDialog
        isOpen={ask === 'discard'}
        onOpenChange={() => setAsk(null)}
        title="Discard this draft?"
        description="The message and its attachments will be deleted."
        cancelLabel="Keep draft"
        actionLabel="Discard"
        onAction={onDiscard}
      />
      <AlertDialog
        isOpen={ask === 'subject'}
        onOpenChange={() => setAsk(null)}
        title="Send without a subject?"
        description="Messages with a subject are easier to find later."
        cancelLabel="Add a subject"
        actionLabel="Send anyway"
        actionVariant="primary"
        onAction={() => {
          setAsk(null);
          send(true);
        }}
      />
    </section>
  );
}

// ============= PAGE =============

interface Outgoing {
  draft: Draft;
  when: string;
}

export default function MailCompose() {
  const isPhone = useMediaQuery('(max-width: 699px)');
  const isRailHidden = useMediaQuery('(max-width: 999px)');
  const showToast = useToast();

  const [folder, setFolder] = useState<FolderId>('inbox');
  const [label, setLabel] = useState<LabelId | null>(null);
  const [query, setQuery] = useState('');
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [mail, setMail] = useState(MAIL);
  const [openMail, setOpenMail] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<Draft[]>([SEED_DRAFT, SECOND_DRAFT]);
  const [openId, setOpenId] = useState<string | null>(SEED_DRAFT.id);
  const [mode, setMode] = useState<WindowMode>('docked');
  const [scheduled, setScheduled] = useState<Outgoing[]>([]);
  const [sent, setSent] = useState<Outgoing[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [serial, setSerial] = useState(1);
  const draft = drafts.find(d => d.id === openId) ?? null;

  const patch = useCallback((id: string, change: Partial<Draft>) => {
    setDrafts(list => list.map(d => (d.id === id ? {...d, ...change} : d)));
    setIsSaving(true);
  }, []);
  useEffect(() => {
    if (!isSaving) return;
    const timer = setTimeout(() => setIsSaving(false), 700);
    return () => clearTimeout(timer);
  }, [isSaving, drafts]);

  const isUploading = drafts.some(d => d.files.some(f => f.progress < 100));
  useEffect(() => {
    if (!isUploading) return;
    const timer = setInterval(() => {
      setDrafts(list => list.map(d => ({...d, files: d.files.map(f => (f.progress < 100 ? {...f, progress: Math.min(100, f.progress + 4)} : f))})));
    }, 1200);
    return () => clearInterval(timer);
  }, [isUploading]);

  const openDraft = (id: string) => {
    setOpenId(id);
    setMode(m => (m === 'min' ? 'docked' : m));
  };
  const compose = (seed: Partial<Draft> = {}) => {
    const id = \`draft-\${serial}\`;
    setSerial(n => n + 1);
    setDrafts(list => [{...EMPTY_DRAFT, ...seed, id}, ...list]);
    openDraft(id);
    setIsNavOpen(false);
  };
  const removeDraft = (id: string) => {
    setDrafts(list => list.filter(d => d.id !== id));
    setOpenId(current => (current === id ? null : current));
  };
  const closeWindow = () => {
    if (!draft) return;
    const isBlank = draft.to.length + draft.files.length === 0 && !draft.subject && !textOf(draft.html);
    if (isBlank) removeDraft(draft.id);
    else setOpenId(null);
  };
  const restore = (item: Draft) => {
    setSent(list => list.filter(o => o.draft.id !== item.id));
    setScheduled(list => list.filter(o => o.draft.id !== item.id));
    setDrafts(list => [item, ...list.filter(d => d.id !== item.id)]);
    openDraft(item.id);
  };
  const dispatch = (when: string | null) => {
    if (!draft) return;
    const item = draft;
    removeDraft(item.id);
    if (when) setScheduled(list => [{draft: item, when}, ...list]);
    else setSent(list => [{draft: item, when: '10:42 AM'}, ...list]);
    const dismiss = showToast({
      body: when ? \`Scheduled for \${when}\` : \`Sent to \${describeRecipients(item)}\`,
      autoHideDuration: 8000,
      uniqueID: 'kite-send',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="secondary"
          onClick={() => {
            restore(item);
            dismiss();
          }}
        />
      ),
    });
  };

  const counts: Record<FolderId, number> = {
    inbox: mail.filter(m => m.isUnread).length,
    drafts: drafts.length,
    scheduled: scheduled.length,
    sent: sent.length,
  };
  const q = query.trim().toLowerCase();
  const visible = mail.filter(m => (!label || m.label === label) && (!q || \`\${m.from} \${m.subject} \${m.body}\`.toLowerCase().includes(q)));
  const outgoing: {draft: Draft; when: string}[] =
    folder === 'drafts' ? drafts.map(d => ({draft: d, when: d.id === openId ? 'Open' : 'Draft'})) : folder === 'scheduled' ? scheduled : sent;
  const visibleOutgoing = outgoing.filter(o => !q || \`\${describeRecipients(o.draft)} \${o.draft.subject}\`.toLowerCase().includes(q));
  const paneTitle = label ? LABELS.find(l => l.id === label)!.name : FOLDERS.find(f => f.id === folder)!.name;

  const go = (next: FolderId, nextLabel: LabelId | null = null) => {
    setFolder(next);
    setLabel(nextLabel);
    setOpenMail(null);
    setIsNavOpen(false);
  };

  const rail = (isInDrawer: boolean) => (
    <nav aria-label="Mailbox" {...stylex.props(s.rail, isInDrawer && s.railInDrawer)}>
      {!isInDrawer && (
        <div {...stylex.props(s.brand)}>
          <KiteMark />
          <Heading level={1} style={{fontSize: '1.0625rem'}}>Kite</Heading>
        </div>
      )}
      <div {...stylex.props(s.composeButton)}>
        <Button label="Compose" variant="primary" width="100%" icon={<Icon icon={PencilLineIcon} size="sm" color="inherit" />} onClick={() => compose()} />
      </div>
      {FOLDERS.map(f => {
        const isOn = folder === f.id && !label;
        return (
          <Tap key={f.id} aria-current={isOn ? 'page' : undefined} xstyle={[s.railItem, isOn && s.railItemOn]} onClick={() => go(f.id)}>
            <Icon icon={f.icon} size="sm" color="inherit" />
            <span {...stylex.props(s.grow)}>{f.name}</span>
            {counts[f.id] > 0 && <span {...stylex.props(s.count)}>{counts[f.id]}</span>}
          </Tap>
        );
      })}
      <div {...stylex.props(s.railHeading)}>Labels</div>
      {LABELS.map(l => (
        <Tap key={l.id} aria-current={label === l.id ? 'page' : undefined} xstyle={[s.railItem, label === l.id && s.railItemOn]} onClick={() => go('inbox', l.id)}>
          <span {...stylex.props(s.labelDot)} style={{backgroundColor: \`var(--color-icon-\${l.tone})\`}} />
          <span {...stylex.props(s.grow)}>{l.name}</span>
        </Tap>
      ))}
      <div {...stylex.props(s.account)}>
        <Avatar name="Dana Whitfield" size="sm" alt="" style={toneVars('blue')} />
        <span {...stylex.props(s.grow)}>
          <div {...stylex.props(s.truncate)} style={{fontWeight: 600, fontSize: '0.8125rem'}}>Dana Whitfield</div>
          <div {...stylex.props(s.truncate, s.small)}>dana@lumenlabs.io</div>
        </span>
      </div>
    </nav>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <style>{LETTER_CSS}</style>
      <Layout
        height="fill"
        padding={0}
        start={isRailHidden ? undefined : <LayoutPanel width={216} padding={0} hasDivider label="Folders">{rail(false)}</LayoutPanel>}
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.listPane)}>
              <header {...stylex.props(s.listHead)}>
                {isRailHidden && <IconButton label="Open folders" icon={<Icon icon={MenuIcon} />} variant="ghost" onClick={() => setIsNavOpen(true)} />}
                <Heading level={isRailHidden ? 1 : 2} style={{fontSize: '1.0625rem'}}>{paneTitle}</Heading>
                <div {...stylex.props(s.search)}>
                  <TextInput label="Search mail" isLabelHidden startIcon={SearchIcon} placeholder="Search" value={query} onChange={setQuery} hasClear />
                </div>
                {isRailHidden && <IconButton label="Compose" icon={<Icon icon={PencilLineIcon} size="sm" color="inherit" />} variant="primary" onClick={() => compose()} />}
              </header>
              <div {...stylex.props(s.listScroll)}>
                {folder === 'inbox'
                  ? (['Today', 'Yesterday', 'Earlier this week'] as const).map(day => {
                      const rows = visible.filter(m => m.day === day);
                      if (rows.length === 0) return null;
                      return (
                        <section key={day} aria-label={day}>
                          <div {...stylex.props(s.day)}>{day}</div>
                          {rows.map(m => {
                            const isOpen = openMail === m.id;
                            const update = (change: Partial<Mail>) => setMail(list => list.map(x => (x.id === m.id ? {...x, ...change} : x)));
                            const tag = LABELS.find(l => l.id === m.label);
                            return (
                              <div key={m.id}>
                                <div {...stylex.props(s.mailRow, isOpen && s.mailRowOpen)}>
                                  <Tap xstyle={[s.star, m.isStarred && s.starOn]} aria-pressed={Boolean(m.isStarred)} aria-label={\`Star \${m.subject}\`} onClick={() => update({isStarred: !m.isStarred})}>
                                    <Icon icon={StarIcon} size="sm" color="inherit" fill={m.isStarred ? 'currentColor' : 'none'} />
                                  </Tap>
                                  <span title={m.isUnread ? 'Unread' : undefined} {...stylex.props(s.unread, m.isUnread && s.unreadOn)} />
                                  <Tap
                                    xstyle={s.mailButton}
                                    aria-expanded={isOpen}
                                    onClick={() => {
                                      setOpenMail(isOpen ? null : m.id);
                                      update({isUnread: false});
                                    }}>
                                    <span {...stylex.props(s.truncate, m.isUnread && s.strong)}>{m.from}</span>
                                    <span {...stylex.props(s.truncate, s.mailText)}>
                                      <span {...stylex.props(m.isUnread && s.strong)}>{m.subject}</span>
                                      {!isOpen && <span {...stylex.props(s.secondary)}>{'\\u2002'}{m.body}</span>}
                                    </span>
                                    <span {...stylex.props(s.mailLabel)}>
                                      {tag && <><span {...stylex.props(s.labelDot)} style={{margin: 0, backgroundColor: \`var(--color-icon-\${tag.tone})\`}} />{tag.name}</>}
                                    </span>
                                    <span {...stylex.props(s.mailTime)}>{m.time}</span>
                                  </Tap>
                                </div>
                                {isOpen && (
                                  <div {...stylex.props(s.mailBody)}>
                                    <p {...stylex.props(s.mailBodyText)}>{m.body}</p>
                                    <Button
                                      label="Reply"
                                      size="sm"
                                      icon={<Icon icon={ReplyIcon} size="sm" />}
                                      onClick={() => compose({to: m.contactId ? [contact(m.contactId)] : [], subject: m.subject.startsWith('Re:') ? m.subject : \`Re: \${m.subject}\`, html: \`<p><br></p><blockquote>\${escapeHtml(m.body)}</blockquote>\`})}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </section>
                      );
                    })
                  : visibleOutgoing.map(o => (
                      <div key={o.draft.id} {...stylex.props(s.mailRow, o.draft.id === openId && s.mailRowOpen)} style={{paddingInlineStart: 24}}>
                        <Tap xstyle={s.mailButton} onClick={() => (folder === 'drafts' ? openDraft(o.draft.id) : folder === 'scheduled' ? restore(o.draft) : compose({...o.draft}))} title={folder === 'scheduled' ? 'Move back to drafts and edit' : folder === 'sent' ? 'Write again' : 'Open draft'}>
                          <span title={describeRecipients(o.draft)} {...stylex.props(s.truncate)}>{describeRecipients(o.draft).replace(/ and (\\d+) more$/, ' +$1')}</span>
                          <span {...stylex.props(s.truncate, s.mailText)}>
                            <span {...stylex.props(s.strong)}>{o.draft.subject || 'No subject'}</span>
                            <span {...stylex.props(s.secondary)}>{'\\u2002'}{textOf(o.draft.html)}</span>
                          </span>
                          <span {...stylex.props(s.mailLabel)} />
                          <span {...stylex.props(s.mailTime)}>{folder === 'scheduled' ? o.when.split(', ').slice(1).join(', ') : o.when}</span>
                        </Tap>
                      </div>
                    ))}
                {(folder === 'inbox' ? visible : visibleOutgoing).length === 0 && (
                  <EmptyState
                    style={{paddingBlock: 72}}
                    icon={<Icon icon={q ? SearchXIcon : FOLDERS.find(f => f.id === folder)!.icon} size="lg" color="secondary" />}
                    title={q ? \`Nothing matches “\${query.trim()}”\` : folder === 'scheduled' ? 'Nothing scheduled' : folder === 'sent' ? 'Nothing sent today' : 'No drafts'}
                    description={q ? 'Try a name or a word from the subject.' : folder === 'scheduled' ? 'Use the arrow beside Send to pick a time.' : folder === 'sent' ? 'Messages you send appear here.' : 'Anything you start writing is saved here.'}
                    actions={q ? <Button label="Clear search" onClick={() => setQuery('')} /> : undefined}
                  />
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />

      <Drawer isOpen={isRailHidden && isNavOpen} onOpenChange={setIsNavOpen} side="start" width={280} label="Folders">
        <DrawerHeader style={{margin: '-16px -16px 0'}} title="Kite" startContent={<KiteMark />} onOpenChange={setIsNavOpen} />
        {rail(true)}
      </Drawer>

      {draft && mode === 'wide' && !isPhone && <div aria-hidden="true" onClick={() => setMode('docked')} {...stylex.props(s.scrim)} />}
      {draft && (
        <ComposeWindow
          key={draft.id}
          draft={draft}
          mode={mode}
          isPhone={isPhone}
          savedLabel={isSaving ? 'Saving' : 'Saved 10:42 AM'}
          onMode={setMode}
          onPatch={change => patch(draft.id, change)}
          onClose={closeWindow}
          onDiscard={() => removeDraft(draft.id)}
          onSend={() => dispatch(null)}
          onSchedule={dispatch}
        />
      )}
    </div>
  );
}
`;export{e as default};