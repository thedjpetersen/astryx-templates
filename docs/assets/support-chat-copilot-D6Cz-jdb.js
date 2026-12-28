var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Support Chat Copilot: a live support inbox where the reply is already
 * written, and every claim in it can be checked.
 *
 * Frame: three panes. Conversations at 312px, the chat, and Copilot at 392px.
 *
 * Copilot reads the chat, checks the account, and writes a reply with numbered
 * sources. A number opens the help article with the exact line it came from.
 * Using the reply puts it in the message box to edit, and nothing goes out until
 * the person sends it. Questions typed to Copilot are answered from the same
 * help articles, or it says it found nothing.
 *
 * Responsive contract:
 * - >=1180px: all three panes.
 * - 760 to 1179px: the chat with Copilot, or with the list after pressing back.
 * - <760px: one pane at a time, with a button above the message box for Copilot.
 *
 * Color: Clearway blue for the person's own messages. Notes are yellow.
 *
 * Fixture policy: five conversations on Tuesday, July 14, 2026. The only timers
 * are the customer typing and answering after a reply is sent.
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowUpIcon, CheckIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type ArticleId =
  | 'hold'
  | 'form'
  | 'refund'
  | 'cancel'
  | 'address'
  | 'fee'
  | 'import'
  | 'twice'
  | 'weight';
type Tone = 'plain' | 'short' | 'warm';
type Pane = 'list' | 'chat' | 'copilot';

/** Help articles. The line in \`key\` is what an answer is based on. */
const ARTICLES: Record<ArticleId, {title: string; before: string; key: string; after: string}> = {
  hold: {
    title: 'Why customs holds a parcel',
    before: 'Canada checks the form on every parcel it receives.',
    key: 'A parcel is held when the form does not say what the item is made of.',
    after: 'It moves again about two business days after a corrected form arrives.',
  },
  form: {
    title: 'Fix a customs form after shipping',
    before: 'Open the parcel and choose Edit customs form.',
    key: 'We send the new form to the carrier right away, and there is no charge.',
    after: 'You have ten days before the parcel is sent back.',
  },
  refund: {
    title: 'Refunds for unused labels',
    before: 'Labels are paid for when you print them.',
    key: 'You can get your money back for 30 days if the label was never scanned.',
    after: 'It returns to your balance within 14 days.',
  },
  cancel: {
    title: 'Cancel a label',
    before: 'Open the label and choose Cancel.',
    key: 'If the button is gray, the carrier has already scanned the label.',
    after: 'Contact us if you think that is wrong.',
  },
  address: {
    title: 'Change a pickup address',
    before: 'Pickups are planned the night before.',
    key: 'You can change the address until 8 PM the night before.',
    after: 'After that, cancel the pickup and book a new one.',
  },
  fee: {
    title: 'What a pickup costs',
    before: 'A pickup is free with five parcels or more.',
    key: 'Canceling is free until the driver is on the way.',
    after: 'After that the fee is $6.',
  },
  import: {
    title: 'Orders stopped importing',
    before: 'We check your store for new orders every five minutes.',
    key: 'Imports stop when the store password changes, until you connect it again.',
    after: 'Missing orders arrive within five minutes of connecting.',
  },
  twice: {
    title: 'Can an order import twice?',
    before: 'Each order keeps the number your store gave it.',
    key: 'We match on that number, so an order is never imported twice.',
    after: 'It is safe to connect a store again at any time.',
  },
  weight: {
    title: 'When a parcel weighs more than the label',
    before: 'Carriers weigh every parcel.',
    key: 'If a parcel is heavier than its label, the carrier bills the difference a week later.',
    after: 'You can see each charge under Billing.',
  },
};

interface Message {
  from: 'them' | 'me' | 'note';
  text: string;
  when: string;
}

interface Chat {
  id: string;
  name: string;
  shop: string;
  about: string;
  wait: string;
  isLate?: boolean;
  isClosed?: boolean;
  messages: Message[];
  /** What Copilot looked up in the account. */
  checked: {label: string; value: string}[];
  /** Replies cite sources as [1] and [2], in the order of \`sources\`. */
  draft: Record<Tone, string>;
  sources: ArticleId[];
  answer: string;
}

const CHATS: Chat[] = [
  {
    id: 'nadia',
    name: 'Nadia Rahman',
    shop: 'Rahman Ceramics',
    about: 'Studio plan, 214 parcels this month',
    wait: '4 min',
    messages: [
      {from: 'them', text: 'Hi! My parcel to Toronto has said “held by customs” since yesterday.', when: '2:02 PM'},
      {from: 'them', text: 'It’s a wedding gift and the wedding is Saturday. Is there anything I can do?', when: '2:03 PM'},
      {from: 'me', text: 'That’s stressful timing, I’m sorry. Let me look at the parcel.', when: '2:05 PM'},
      {from: 'them', text: 'Thank you. It’s a stoneware serving bowl, if that helps.', when: '2:06 PM'},
    ],
    checked: [
      {label: 'Parcel', value: 'CW 4471 9032'},
      {label: 'Held in', value: 'Mississauga, since July 13'},
      {label: 'Customs form', value: 'Says “gift”, no material'},
    ],
    draft: {
      plain:
        'I found it. The customs form says “gift” but not what it’s made of, and that is why it’s being held [1]. Open the parcel, choose Edit customs form, and write “stoneware serving bowl”. We send it to the carrier right away, at no charge [2]. It usually moves again in two business days, so Thursday, in time for Saturday.',
      short:
        'The form is missing what the item is made of [1]. Choose Edit customs form, write “stoneware serving bowl”, and we send it on for free [2]. It should move by Thursday.',
      warm:
        'Good news, this one is easy to fix, and there is still time before Saturday. The form says “gift” but not what it’s made of, so customs is holding it [1]. Choose Edit customs form and write “stoneware serving bowl”. We send it on right away, at no charge [2]. Parcels usually move again in two business days. I’ll keep an eye on it for you.',
    },
    sources: ['hold', 'form'],
    answer: 'Done! I just saved the new form. Thank you so much, you saved the gift.',
  },
  {
    id: 'kenji',
    name: 'Kenji Mori',
    shop: 'Mori Paper Goods',
    about: 'Pro plan, 1,060 parcels this month',
    wait: '18 min',
    isLate: true,
    messages: [
      {from: 'them', text: 'No new orders have come in since this morning. My store has 23 that aren’t showing up here.', when: '1:48 PM'},
      {from: 'them', text: 'I don’t want to end up with doubles if I reconnect it.', when: '1:52 PM'},
    ],
    checked: [
      {label: 'Last import', value: 'Today, 8:55 AM'},
      {label: 'Store connection', value: 'Password not accepted'},
      {label: 'Orders waiting', value: '23'},
    ],
    draft: {
      plain:
        'Your store stopped accepting our password at 8:55 this morning, which usually means the password was changed [1]. Go to Settings, choose your store, and connect it again. All 23 orders should be here within five minutes. You won’t get doubles, because we match on the order number [2].',
      short:
        'Your store password changed this morning, so imports stopped [1]. Connect the store again in Settings and all 23 come in, with no doubles [2].',
      warm:
        'Thanks for telling us, and sorry about the wait. Your store stopped accepting our password at 8:55 this morning, usually because it was changed [1]. Connect it again in Settings and all 23 orders should arrive within five minutes. It’s completely safe. We match on the order number, so you won’t get doubles [2].',
    },
    sources: ['import', 'twice'],
    answer: 'You’re right, my partner changed the password. All 23 just came in.',
  },
  {
    id: 'owen',
    name: 'Owen Pike',
    shop: 'Pike & Daughters',
    about: 'Starter plan, 31 parcels this month',
    wait: '9 min',
    messages: [
      {from: 'them', text: 'I printed a label for the wrong size box. Can I get the $14.20 back?', when: '1:57 PM'},
    ],
    checked: [
      {label: 'Label', value: 'Printed July 11, $14.20'},
      {label: 'Scanned', value: 'Never'},
      {label: 'Refund ends', value: 'August 10'},
    ],
    draft: {
      plain:
        'Yes. That label was never scanned, so you can get the full $14.20 back until August 10 [1]. Open the label and choose Cancel [2]. The money returns to your balance within 14 days.',
      short: 'Yes, all $14.20. Open the label and choose Cancel [2]. It was never scanned, so it qualifies [1].',
      warm:
        'Yes, you can, and it only takes a moment. The label was never scanned, so the full $14.20 is yours until August 10 [1]. Open it and choose Cancel [2], and the money returns to your balance within 14 days.',
    },
    sources: ['refund', 'cancel'],
    answer: 'Canceled it. Easy, thanks.',
  },
  {
    id: 'lucia',
    name: 'Lucia Ferro',
    shop: 'Ferro Olive Oil',
    about: 'Studio plan, 96 parcels this month',
    wait: '2 min',
    messages: [
      {from: 'them', text: 'Can tomorrow’s pickup come to the warehouse and not the shop? 88 Dock Road.', when: '2:08 PM'},
    ],
    checked: [
      {label: 'Pickup', value: 'July 15, 9 AM to noon'},
      {label: 'Address', value: '12 Vine Street'},
      {label: 'Can change until', value: 'Tonight, 8 PM'},
    ],
    draft: {
      plain:
        'Yes, you have until 8 PM tonight to change it [1]. Open the pickup, choose Edit address, and enter 88 Dock Road. The time stays the same, 9 AM to noon.',
      short: 'Yes. Open the pickup, choose Edit address, and enter 88 Dock Road before 8 PM tonight [1].',
      warm:
        'Of course. You have until 8 PM tonight to change it [1]. Open the pickup, choose Edit address, and enter 88 Dock Road. The driver will still come between 9 AM and noon.',
    },
    sources: ['address'],
    answer: 'Changed it. Grazie!',
  },
  {
    id: 'grace',
    name: 'Grace Obi',
    shop: 'Obi Textiles',
    about: 'Studio plan, 140 parcels this month',
    wait: 'Yesterday',
    isClosed: true,
    messages: [
      {from: 'them', text: 'I was charged $3.10 a week after I sent a parcel. Why?', when: '4:20 PM'},
      {from: 'me', text: 'The parcel weighed a little more than the label said, so the carrier billed the difference. You can see it under Billing.', when: '4:26 PM'},
      {from: 'them', text: 'Ah, that makes sense. Thanks!', when: '4:29 PM'},
    ],
    checked: [],
    draft: {plain: '', short: '', warm: ''},
    sources: ['weight'],
    answer: '',
  },
];

const COMMON = new Set(['what', 'when', 'does', 'have', 'they', 'their', 'with', 'this', 'that', 'long', 'much', 'about', 'your', 'will', 'from', 'after', 'were', 'there']);

/** Finds the help article that shares the most words with a question. */
function findArticle(question: string): ArticleId | null {
  const words = question
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(word => word.length > 3 && !COMMON.has(word))
    .map(word => word.slice(0, 5));
  let best: ArticleId | null = null;
  let most = 0;
  for (const id of Object.keys(ARTICLES) as ArticleId[]) {
    const article = ARTICLES[id];
    const title = article.title.toLowerCase();
    const text = \`\${article.before} \${article.key} \${article.after}\`.toLowerCase();
    const score = words.reduce(
      (sum, word) => sum + (title.includes(word) ? 3 : 0) + (text.includes(word) ? 1 : 0),
      0,
    );
    if (score > most) {
      most = score;
      best = id;
    }
  }
  return best;
}

function withoutCitations(text: string): string {
  return text.replace(/ \\[\\d\\]/g, '');
}

// ============= STYLES =============

const MID = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1F5BE0, #86ACFF)',
  '--color-text-accent': 'light-dark(#1A4FC6, #9DBCFF)',
  '--color-icon-accent': 'light-dark(#1A4FC6, #9DBCFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #071C4D)',
  '--color-accent-muted': 'light-dark(#E3EBFD, #1C2C50)',
  '--color-background-body': 'light-dark(#F0F3F9, #0E1119)',
  '--color-background-surface': 'light-dark(#FFFFFF, #161A24)',
  '--color-text-primary': 'light-dark(#141B2B, #EBEFF7)',
  '--color-text-secondary': 'light-dark(#525D73, #A7B1C5)',
  '--color-border': 'light-dark(#DFE5F0, #293041)',
  '--color-border-emphasized': 'light-dark(#BDC8DC, #465069)',
  '--color-neutral': 'light-dark(rgba(24, 52, 110, 0.08), rgba(208, 222, 255, 0.12))',
  '--cw-mine': 'light-dark(#1F5BE0, #2E5FC9)',
  '--cw-theirs': 'light-dark(#EEF1F7, #232938)',
  '--cw-note': 'light-dark(#FFF1C9, #3D331A)',
  '--cw-on-note': 'light-dark(#4F3B00, #F6E3AC)',
  '--cw-mark': 'light-dark(#FFE58A, #6B5514)',
  '--cw-late': 'light-dark(#A83A12, #FFA988)',
  '--cw-panel': 'light-dark(#F4F7FE, #131826)',
} as CSSProperties;

const bounce = stylex.keyframes({
  '0%, 60%, 100%': {transform: 'none', opacity: 0.45},
  '30%': {transform: 'translateY(-4px)', opacity: 1},
});
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(8px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  root: {
    display: 'grid',
    gridTemplateColumns: {
      default: '312px minmax(0, 1fr) 392px',
      [MID]: 'minmax(0, 1fr) 372px',
      [PHONE]: 'minmax(0, 1fr)',
    },
    height: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    overflow: 'hidden',
  },
  rootList: {
    gridTemplateColumns: {
      default: '312px minmax(0, 1fr) 392px',
      [MID]: '312px minmax(0, 1fr)',
      [PHONE]: 'minmax(0, 1fr)',
    },
  },
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},

  // ---- list ----
  list: {
    display: {default: 'flex', [MID]: 'none'},
    flexDirection: 'column',
    minHeight: 0,
    paddingBlockStart: 18,
  },
  listShown: {display: 'flex'},
  listHead: {display: 'flex', flexDirection: 'column', gap: 14, paddingInline: 20, paddingBlockEnd: 12},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, lineHeight: '26px', fontWeight: 700},
  rows: {margin: 0, padding: 0, paddingInline: 10, paddingBlockEnd: 16, listStyleType: 'none', overflowY: 'auto'},
  row: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    paddingBlock: 12,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': 'var(--color-background-surface)',
    },
    boxShadow: '0 1px 3px var(--color-shadow)',
  },
  rowTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  name: {
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 650,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  wait: {
    flexShrink: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  late: {color: 'var(--cw-late)', fontWeight: 650},
  snippet: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
    overflow: 'hidden',
    fontSize: 14,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },

  // ---- chat ----
  chat: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  chatShown: {display: 'flex'},
  chatHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingInline: {default: 24, [PHONE]: 14},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  back: {display: {default: 'none', [MID]: 'block'}, marginInlineStart: -6},
  touch: {width: 40, height: 40, borderRadius: 999},
  fixed: {flexShrink: 0},
  who: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: 17,
    lineHeight: '23px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  quiet: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  thread: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  threadInner: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    gap: 6,
    minHeight: '100%',
    maxWidth: 720,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 14},
    paddingBlock: 20,
  },
  message: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    maxWidth: '78%',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '260ms',
  },
  messageMine: {alignSelf: 'flex-end', alignItems: 'flex-end'},
  bubble: {
    paddingBlock: 10,
    paddingInline: 15,
    borderRadius: 20,
    borderEndStartRadius: 6,
    backgroundColor: 'var(--cw-theirs)',
    fontSize: 15,
    lineHeight: '22px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  bubbleMine: {
    borderEndStartRadius: 20,
    borderEndEndRadius: 6,
    backgroundColor: 'var(--cw-mine)',
    color: '#FFFFFF',
  },
  bubbleNote: {backgroundColor: 'var(--cw-note)', color: 'var(--cw-on-note)'},
  when: {
    marginBlock: '3px 8px',
    marginInline: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  typing: {display: 'flex', gap: 5, paddingBlock: 15},
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    backgroundColor: 'var(--color-text-secondary)',
    animationName: {default: bounce, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationIterationCount: 'infinite',
  },
  typingLate: (delay: number) => ({animationDelay: \`\${delay}ms\`}),

  composerArea: {
    width: '100%',
    maxWidth: 720,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 24, [PHONE]: 12},
    paddingBlockEnd: {default: 20, [PHONE]: 12},
  },
  callCopilot: {
    display: {default: 'none', [PHONE]: 'flex'},
    alignItems: 'center',
    gap: 9,
    width: '100%',
    minHeight: 46,
    marginBlockEnd: 8,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  composer: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    padding: 8,
  },
  composerNote: {backgroundColor: 'var(--cw-note)', borderColor: 'transparent', color: 'var(--cw-on-note)'},
  area: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 46,
    maxHeight: 220,
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 15, [PHONE]: 16},
    lineHeight: '22px',
    resize: 'none',
    outline: 'none',
    fieldSizing: 'content',
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 1},
  },
  composerFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  send: {width: 40, height: 40, borderRadius: 999},
  closed: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBlock: 12,
    paddingInline: 18,
    borderRadius: 18,
    backgroundColor: 'var(--color-neutral)',
    fontSize: 15,
    lineHeight: '22px',
  },

  // ---- copilot ----
  copilot: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexDirection: 'column',
    minHeight: 0,
    backgroundColor: 'var(--cw-panel)',
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  copilotShown: {display: 'flex'},
  copilotAway: {display: {default: 'flex', [MID]: 'none'}},
  copilotHead: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 68, paddingInline: {default: 22, [PHONE]: 14}},
  phoneBack: {display: {default: 'none', [PHONE]: 'block'}},
  copilotBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 22,
    paddingInline: {default: 22, [PHONE]: 14},
    paddingBlockEnd: 20,
  },
  facts: {margin: 0, display: 'grid', gap: 5, fontSize: 14, lineHeight: '20px'},
  fact: {display: 'grid', gridTemplateColumns: '122px minmax(0, 1fr)', columnGap: 10},
  factLabel: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, fontWeight: 600},
  draft: {
    borderRadius: 22,
    padding: 18,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 1px 3px var(--color-shadow), 0 14px 32px -20px var(--color-shadow)',
  },
  draftText: {margin: 0, marginBlockStart: 14, fontSize: 15, lineHeight: '24px', textWrap: 'pretty'},
  cite: {
    display: 'inline-grid',
    placeItems: 'center',
    minWidth: 20,
    height: 20,
    marginInline: 1,
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 700,
    verticalAlign: 'baseline',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  citeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  use: {width: '100%', height: 44, marginBlockStart: 16, borderRadius: 14, fontSize: 15, fontWeight: 650},
  sources: {display: 'flex', flexDirection: 'column', gap: 8},
  source: {borderRadius: 16, backgroundColor: 'var(--color-neutral)', overflow: 'hidden'},
  sourceButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    minHeight: 46,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  passage: {
    margin: 0,
    paddingInline: 14,
    paddingBlockEnd: 14,
    fontSize: 14,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  key: {
    backgroundColor: 'var(--cw-mark)',
    color: 'var(--color-text-primary)',
    borderRadius: 4,
    paddingInline: 2,
    boxDecorationBreak: 'clone',
  },
  question: {margin: 0, marginBlockEnd: 6, fontSize: 15, lineHeight: '22px', fontWeight: 650},
  answer: {margin: 0, marginBlockEnd: 10, fontSize: 15, lineHeight: '23px'},
  ask: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: {default: 22, [PHONE]: 14},
    paddingBlock: '10px 20px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  solved: {margin: 0, fontSize: 15, lineHeight: '23px'},
});

// ============= PIECES =============

function CopilotMark({size}: {size: number}) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M9.5 3H4.5A1.5 1.5 0 0 0 3 4.5v5A6.5 6.5 0 1 0 9.5 3Z" fill="var(--color-accent)" />
      <circle cx="15.5" cy="15.5" r="6.6" fill="var(--color-text-primary)" stroke="var(--cw-panel)" strokeWidth="1.6" />
      <path d="m12.7 15.6 2 2 3.6-4" stroke="var(--cw-panel)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface SourceProps {
  id: ArticleId;
  number?: number;
  isOpen: boolean;
  onToggle: () => void;
}

function Source({id, number, isOpen, onToggle}: SourceProps) {
  const article = ARTICLES[id];
  return (
    <div {...stylex.props(s.source)}>
      <button type="button" aria-expanded={isOpen} onClick={onToggle} {...stylex.props(s.sourceButton)}>
        {number !== undefined && <span {...stylex.props(s.cite, isOpen && s.citeOn)}>{number}</span>}
        {article.title}
      </button>
      {isOpen && (
        <p {...stylex.props(s.passage)}>
          {article.before} <mark {...stylex.props(s.key)}>{article.key}</mark> {article.after}
        </p>
      )}
    </div>
  );
}

// ============= PAGE =============

interface Asked {
  question: string;
  found: ArticleId | null;
}

export default function SupportChatCopilot() {
  const [chats, setChats] = useState(CHATS);
  const [chatId, setChatId] = useState('nadia');
  const [filter, setFilter] = useState('open');
  const [query, setQuery] = useState('');
  const [pane, setPane] = useState<Pane>('chat');
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [mode, setMode] = useState('reply');
  const [tone, setTone] = useState<Tone>('plain');
  const [openSource, setOpenSource] = useState<ArticleId | null>('hold');
  const [asked, setAsked] = useState<Record<string, Asked>>({});
  const [ask, setAsk] = useState('');
  const [typing, setTyping] = useState<string[]>([]);
  const [sent, setSent] = useState<string[]>([]);
  const [answered, setAnswered] = useState<string[]>([]);
  const timers = useRef<number[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const chat = chats.find(item => item.id === chatId) ?? chats[0];
  const text = texts[chat.id] ?? '';
  const isNote = mode === 'note';
  const isTyping = typing.includes(chat.id);
  const wasAnswered = answered.includes(chat.id);
  const draft = chat.draft[tone];
  const isInBox = draft !== '' && text === withoutCitations(draft);
  const answer = asked[chat.id];
  const openCount = chats.filter(item => !item.isClosed).length;
  const words = query.trim().toLowerCase();
  const shown = chats.filter(
    item =>
      (filter === 'closed') === Boolean(item.isClosed) &&
      \`\${item.name} \${item.shop} \${item.messages.map(message => message.text).join(' ')}\`
        .toLowerCase()
        .includes(words),
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(timer => window.clearTimeout(timer));
  }, []);
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [chat.id, chat.messages.length, isTyping, pane]);

  const say = (id: string, message: Message) =>
    setChats(list =>
      list.map(item => (item.id === id ? {...item, messages: [...item.messages, message]} : item)),
    );
  const setText = (value: string) => setTexts(all => ({...all, [chat.id]: value}));
  const setClosed = (isClosed: boolean) => {
    setChats(list => list.map(item => (item.id === chat.id ? {...item, isClosed} : item)));
    setFilter(isClosed ? 'closed' : 'open');
  };

  const open = (item: Chat) => {
    setChatId(item.id);
    setPane('chat');
    setTone('plain');
    setMode('reply');
    setAsk('');
    setOpenSource(null);
  };
  const applyDraft = () => {
    setMode('reply');
    setText(withoutCitations(draft));
    setPane('chat');
    areaRef.current?.focus();
  };
  const send = () => {
    const value = text.trim();
    if (!value) return;
    const {id, answer: reply} = chat;
    say(id, {from: isNote ? 'note' : 'me', text: value, when: '2:10 PM'});
    setText('');
    if (isNote || sent.includes(id) || !reply) return;
    setSent(list => [...list, id]);
    timers.current.push(
      window.setTimeout(() => setTyping(list => [...list, id]), 900),
      window.setTimeout(() => {
        setTyping(list => list.filter(item => item !== id));
        setAnswered(list => [...list, id]);
        say(id, {from: 'them', text: reply, when: '2:12 PM'});
      }, 3200),
    );
  };
  const askCopilot = (event: FormEvent) => {
    event.preventDefault();
    const question = ask.trim();
    if (!question) return;
    setAsked(all => ({...all, [chat.id]: {question, found: findArticle(question)}}));
    setAsk('');
  };
  const toggleSource = (id: ArticleId) => setOpenSource(openSource === id ? null : id);

  const draftParts: ReactNode[] = draft.split(/(\\[\\d\\])/).map((part, index) => {
    const match = /^\\[(\\d)\\]$/.exec(part);
    if (!match) return part;
    const number = Number(match[1]);
    const id = chat.sources[number - 1];
    return (
      <button
        key={\`\${index} \${part}\`}
        type="button"
        aria-label={\`Source \${number}, \${ARTICLES[id].title}\`}
        aria-pressed={openSource === id}
        onClick={() => toggleSource(id)}
        {...stylex.props(s.cite, openSource === id && s.citeOn)}>
        {number}
      </button>
    );
  });

  const first = chat.name.split(' ')[0];
  const lastMessage = chat.messages[chat.messages.length - 1];
  const needsReply = !chat.isClosed && !sent.includes(chat.id) && lastMessage.from !== 'me';

  let copilotTop: ReactNode;
  if (chat.isClosed) {
    copilotTop = <p {...stylex.props(s.solved)}>This conversation is closed. {first} got an answer.</p>;
  } else if (wasAnswered) {
    copilotTop = (
      <div {...stylex.props(s.draft)}>
        <h2 {...stylex.props(s.h2)}>This looks solved</h2>
        <p {...stylex.props(s.solved)}>{first} says it worked. If they write again, it opens back up.</p>
        <Button label="Close conversation" variant="primary" xstyle={s.use} onClick={() => setClosed(true)} />
      </div>
    );
  } else if (sent.includes(chat.id)) {
    copilotTop = (
      <div {...stylex.props(s.draft)}>
        <h2 {...stylex.props(s.h2)}>Reply sent</h2>
        <p {...stylex.props(s.solved)}>Copilot reads the next message as soon as {first} writes back.</p>
      </div>
    );
  } else {
    copilotTop = (
      <>
        <dl {...stylex.props(s.facts)}>
          {chat.checked.map(fact => (
            <div key={fact.label} {...stylex.props(s.fact)}>
              <dt {...stylex.props(s.factLabel)}>{fact.label}</dt>
              <dd {...stylex.props(s.factValue)}>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <section aria-label="Suggested reply" {...stylex.props(s.draft)}>
          <SegmentedControl
            label="How it sounds"
            layout="fill"
            value={tone}
            onChange={value => setTone(value as Tone)}>
            <SegmentedControlItem value="plain" label="Plain" />
            <SegmentedControlItem value="short" label="Shorter" />
            <SegmentedControlItem value="warm" label="Warmer" />
          </SegmentedControl>
          <p {...stylex.props(s.draftText)}>{draftParts}</p>
          <Button
            label={isInBox ? 'In your message box' : 'Use this reply'}
            variant={isInBox ? 'secondary' : 'primary'}
            icon={isInBox ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
            xstyle={s.use}
            onClick={applyDraft}
          />
        </section>
        <section aria-label="Sources" {...stylex.props(s.sources)}>
          {chat.sources.map((id, index) => (
            <Source
              key={id}
              id={id}
              number={index + 1}
              isOpen={openSource === id}
              onToggle={() => toggleSource(id)}
            />
          ))}
        </section>
      </>
    );
  }

  return (
    <main style={brandVars} {...stylex.props(s.root, pane === 'list' && s.rootList)}>
      <section aria-label="Conversations" {...stylex.props(s.list, pane === 'list' && s.listShown)}>
        <div {...stylex.props(s.listHead)}>
          <div {...stylex.props(s.brand)}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <rect width="28" height="28" rx="9" fill="#1F5BE0" />
              <path d="M6 18.5c5 0 4-9 9-9h6.5M18 6l3.8 3.5L18 13" stroke="#FFFFFF" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Clearway support
          </div>
          <TextInput
            label="Search conversations"
            isLabelHidden
            startIcon={SearchIcon}
            placeholder="Search"
            value={query}
            onChange={setQuery}
            hasClear
          />
          <SegmentedControl label="Which conversations" layout="fill" value={filter} onChange={setFilter}>
            <SegmentedControlItem value="open" label={\`Open \${openCount}\`} />
            <SegmentedControlItem value="closed" label={\`Closed \${chats.length - openCount}\`} />
          </SegmentedControl>
        </div>
        {shown.length === 0 ? (
          <EmptyState
            isCompact
            title={words ? 'Nothing matches' : 'All caught up'}
            description={words ? 'Try a name or a word from the chat.' : 'New conversations show up here.'}
          />
        ) : (
          <ul {...stylex.props(s.rows)}>
            {shown.map(item => {
              const last = item.messages[item.messages.length - 1];
              const isWaiting = !item.isClosed && last.from === 'them' && !answered.includes(item.id);
              let status = item.wait;
              if (!isWaiting && !item.isClosed) status = 'Now';
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === chat.id ? 'true' : undefined}
                    onClick={() => open(item)}
                    {...stylex.props(s.row, item.id === chat.id && s.rowOn)}>
                    <Avatar name={item.name} size={40} />
                    <span style={{minWidth: 0}}>
                      <span {...stylex.props(s.rowTop)}>
                        <span {...stylex.props(s.name)}>{item.name}</span>
                        <span {...stylex.props(s.wait, isWaiting && item.isLate && s.late)}>{status}</span>
                      </span>
                      <span {...stylex.props(s.snippet)}>
                        {last.from === 'me' ? \`You: \${last.text}\` : last.text}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label={\`Chat with \${chat.name}\`} {...stylex.props(s.chat, pane === 'chat' && s.chatShown)}>
        <header {...stylex.props(s.chatHead)}>
          {pane !== 'list' && (
            <span {...stylex.props(s.back)}>
              <IconButton
                label="All conversations"
                icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />}
                variant="ghost"
                xstyle={s.touch}
                onClick={() => setPane('list')}
              />
            </span>
          )}
          <Avatar name={chat.name} size={40} />
          <div {...stylex.props(s.who)}>
            <h1 {...stylex.props(s.h1)}>{chat.name}</h1>
            <div {...stylex.props(s.quiet)}>
              {chat.shop}, {chat.about}
            </div>
          </div>
          {!chat.isClosed && (
            <Button label="Close" variant="secondary" xstyle={s.fixed} onClick={() => setClosed(true)} />
          )}
        </header>

        <div ref={threadRef} tabIndex={0} role="log" aria-label="Messages" {...stylex.props(s.thread)}>
          <div {...stylex.props(s.threadInner)}>
            {chat.messages.map((message, index) => {
              const next = chat.messages[index + 1];
              const isLast = !next || next.from !== message.from;
              const isTheirs = message.from === 'them';
              return (
                <div
                  key={\`\${chat.id} \${index}\`}
                  {...stylex.props(s.message, !isTheirs && s.messageMine)}>
                  <span
                    {...stylex.props(
                      s.bubble,
                      !isTheirs && s.bubbleMine,
                      message.from === 'note' && s.bubbleNote,
                    )}>
                    {message.text}
                  </span>
                  {isLast && (
                    <span {...stylex.props(s.when)}>
                      {message.from === 'note' ? \`Note, only your team sees it, \${message.when}\` : message.when}
                    </span>
                  )}
                </div>
              );
            })}
            {isTyping && (
              <div role="status" aria-label={\`\${first} is typing\`} {...stylex.props(s.message)}>
                <span {...stylex.props(s.bubble, s.typing)}>
                  {[0, 150, 300].map(delay => (
                    <span key={delay} {...stylex.props(s.typingDot, s.typingLate(delay))} />
                  ))}
                </span>
              </div>
            )}
          </div>
        </div>

        <div {...stylex.props(s.composerArea)}>
          {chat.isClosed ? (
            <div {...stylex.props(s.closed)}>
              This conversation is closed.
              <Button label="Open it again" variant="secondary" onClick={() => setClosed(false)} />
            </div>
          ) : (
            <>
              {(needsReply || wasAnswered) && !text && (
                <button type="button" onClick={() => setPane('copilot')} {...stylex.props(s.callCopilot)}>
                  <CopilotMark size={18} />
                  {wasAnswered ? 'This looks solved' : 'Copilot wrote a reply'}
                </button>
              )}
              <form
                onSubmit={event => {
                  event.preventDefault();
                  send();
                }}
                {...stylex.props(s.composer, isNote && s.composerNote)}>
                <textarea
                  ref={areaRef}
                  rows={1}
                  aria-label={isNote ? 'Note for your team' : \`Message to \${first}\`}
                  placeholder={isNote ? 'Write a note for your team' : \`Write to \${first}\`}
                  value={text}
                  onChange={event => setText(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                      event.preventDefault();
                      send();
                    }
                  }}
                  {...stylex.props(s.area)}
                />
                <div {...stylex.props(s.composerFoot)}>
                  <SegmentedControl label="Kind of message" value={mode} onChange={setMode}>
                    <SegmentedControlItem value="reply" label="Reply" />
                    <SegmentedControlItem value="note" label="Note" />
                  </SegmentedControl>
                  <IconButton
                    label={isNote ? 'Save note' : 'Send'}
                    type="submit"
                    variant="primary"
                    icon={<Icon icon={ArrowUpIcon} size="md" color="inherit" />}
                    xstyle={s.send}
                    isDisabled={!text.trim()}
                  />
                </div>
              </form>
            </>
          )}
        </div>
      </section>

      <aside
        aria-label="Copilot"
        {...stylex.props(s.copilot, pane === 'copilot' && s.copilotShown, pane === 'list' && s.copilotAway)}>
        <div {...stylex.props(s.copilotHead)}>
          <span {...stylex.props(s.phoneBack)}>
            <IconButton
              label="Back to the chat"
              icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />}
              variant="ghost"
              xstyle={s.touch}
              onClick={() => setPane('chat')}
            />
          </span>
          <CopilotMark size={22} />
          <h2 {...stylex.props(s.h2)}>Copilot</h2>
        </div>
        <div {...stylex.props(s.copilotBody)}>
          {copilotTop}
          {answer && (
            <section aria-label="Your question" role="status">
              <p {...stylex.props(s.question)}>{answer.question}</p>
              {answer.found ? (
                <>
                  <p {...stylex.props(s.answer)}>{ARTICLES[answer.found].key}</p>
                  <Source
                    id={answer.found}
                    isOpen={openSource === answer.found}
                    onToggle={() => answer.found && toggleSource(answer.found)}
                  />
                </>
              ) : (
                <p {...stylex.props(s.answer)}>None of your help articles cover that.</p>
              )}
            </section>
          )}
        </div>
        <form onSubmit={askCopilot} {...stylex.props(s.ask)}>
          <div {...stylex.props(s.grow)}>
            <TextInput
              label="Ask Copilot"
              isLabelHidden
              size="lg"
              placeholder="Ask about refunds, pickups, customs"
              value={ask}
              onChange={setAsk}
              controlStyle={{height: 42, borderRadius: 14}}
            />
          </div>
          <IconButton
            label="Ask"
            type="submit"
            variant="secondary"
            icon={<Icon icon={ArrowUpIcon} size="md" color="inherit" />}
            xstyle={s.touch}
            isDisabled={!ask.trim()}
          />
        </form>
      </aside>
    </main>
  );
}
`;export{e as default};