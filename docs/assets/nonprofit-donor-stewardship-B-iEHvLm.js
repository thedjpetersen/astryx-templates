var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Nonprofit Donor Stewardship: who gave, what it did, and who still needs thanks.
 *
 * Frame: LayoutHeader (mark, thanks owed) | LayoutPanel start 340: donors with
 * eight years of giving as small bars | LayoutContent: one donor, every year
 * stacked by campaign, then gifts and contacts in order | LayoutPanel end 408:
 * the thank-you itself, as a card, a call or an email.
 *
 * Sending a thank-you closes the gift it answers: the red note leaves the list,
 * the gift row says how long the thanks took, and the count in the header drops.
 *
 * Responsive contract:
 * - >=1240px: donors, donor and thank-you side by side.
 * - <1240px: the thank-you follows the donor in the same column.
 * - <760px: the list is the page; a donor opens over it, with Back.
 *
 * Container policy: rows and rules. The card is the only object with a shadow.
 *
 * Color policy: tokens plus library red. Campaigns keep one color each in every
 * chart. Late thanks use words as well as color.
 *
 * Fixture policy: fixed gifts; today is July 9, 2026.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, CoffeeIcon, GiftIcon, MailIcon, MailOpenIcon, PhoneIcon, SearchIcon} from 'lucide-react';

// ============= CAMPAIGNS =============

type CampaignId = 'room' | 'bus' | 'gala' | 'any';

const CAMPAIGNS: {id: CampaignId; name: string; /** Dollars for one unit of good. */ unit: number; did: string}[] = [
  {id: 'room', name: 'New reading room', unit: 20, did: 'put {n} books on the shelves of the new reading room'},
  {id: 'bus', name: 'Book bus', unit: 85, did: 'paid for {n} stops on the book bus route'},
  {id: 'gala', name: 'Winter dinner', unit: 40, did: 'gave {n} kids a book to keep over winter break'},
  {id: 'any', name: 'Where it’s needed', unit: 25, did: 'covered {n} hours of tutoring'},
];

const campaignOf = (id: CampaignId) => CAMPAIGNS.find(one => one.id === id)!;

// ============= DATES =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const YEARS = Array.from({length: 12}, (_, i) => 2015 + i);

/** Days since 2015 began, close enough to count gaps. */
function dayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return (year - 2015) * 365 + BEFORE[month - 1] + day;
}

const TODAY = '2026-07-09';
const NOW = dayOf(TODAY);

function dateWords(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return \`\${MONTHS[month - 1]} \${day}\`;
}

function daysWords(days: number): string {
  return days === 0 ? 'the same day' : days === 1 ? 'in 1 day' : \`in \${days} days\`;
}

// ============= DONORS =============

type Way = 'card' | 'call' | 'email' | 'visit';

interface Gift {
  id: string;
  date: string;
  amount: number;
  campaign: CampaignId;
  thanks: {way: Way; days: number} | null;
}

interface Touch {
  id: string;
  date: string;
  way: Way;
  note: string;
}

interface Donor {
  id: string;
  name: string;
  /** How a letter opens. */
  dear: string;
  about: string;
  phone: string;
  /** Something true to say on a call. */
  ask: string;
  gifts: Gift[];
  touches: Touch[];
}

/** Gifts read "date amount campaign way days"; a gift with no way is unthanked. */
function donor(id: string, name: string, dear: string, about: string, ask: string, gifts: string[], touches: [string, Way, string][]): Donor {
  return {
    id,
    name,
    dear,
    about,
    ask,
    phone: \`(555) 010-\${String(1200 + id.length * 137 + gifts.length * 11).slice(0, 4)}\`,
    gifts: gifts.map((line, i) => {
      const [date, amount, campaign, way, days] = line.split(' ');
      return {id: \`\${id}-\${i}\`, date, amount: Number(amount), campaign: campaign as CampaignId, thanks: way ? {way: way as Way, days: Number(days)} : null};
    }),
    touches: touches.map(([date, way, note], i) => ({id: \`\${id}-t\${i}\`, date, way, note})),
  };
}

const DONORS: Donor[] = [
  donor(
    'okafor',
    'Marguerite Okafor',
    'Marguerite',
    'Retired school librarian. Reads to second graders on Tuesdays.',
    'How did the Tuesday group like the new beanbags?',
    ['2015-12-10 500 any card 4', '2016-12-02 750 any card 3', '2017-11-28 1000 gala card 6', '2018-12-05 1500 gala call 2', '2019-05-14 1000 bus card 3', '2019-12-09 1500 gala card 5', '2020-12-01 2500 any call 1', '2021-06-18 1500 bus card 4', '2021-12-07 2500 gala card 3', '2022-12-06 4000 gala call 1', '2023-04-20 3500 bus card 2', '2023-12-12 2500 gala card 4', '2024-12-03 6500 room visit 2', '2025-03-11 4000 room call 1', '2025-12-02 5000 gala card 3', '2026-07-05 10000 room'],
    [
      ['2026-05-19', 'visit', 'Walked through the reading room while it was being painted.'],
      ['2026-02-10', 'call', 'Asked if the room could be named for her sister.'],
      ['2025-10-22', 'card', 'Birthday card signed by her Tuesday readers.'],
    ],
  ),
  donor(
    'brightwater',
    'Brightwater Paper',
    'everyone at Brightwater',
    'Paper mill in town. Sends a team to pack books each fall.',
    'Is the team coming to pack books again in October?',
    ['2019-09-12 3000 bus card 5', '2020-09-10 3000 bus email 1', '2021-09-14 5000 bus card 6', '2022-09-13 5000 bus card 3', '2023-09-12 6000 bus card 4', '2024-09-10 7500 bus call 2', '2025-09-09 7500 bus card 3', '2026-07-01 8000 room'],
    [
      ['2026-04-16', 'visit', 'Toured the mill and met the new plant manager.'],
      ['2025-10-17', 'visit', '14 people packed 900 books.'],
    ],
  ),
  donor(
    'reyes',
    'Dean and Alma Reyes',
    'Dean and Alma',
    'Their three kids all learned to read here.',
    'How is Mateo’s first summer job going?',
    ['2017-12-20 100 any card 5', '2018-12-18 150 any card 4', '2019-12-19 200 gala card 3', '2020-12-21 200 any card 6', '2021-12-20 250 gala card 4', '2022-12-19 300 gala card 2', '2023-12-18 400 gala card 3', '2024-12-16 500 gala card 5', '2025-12-15 500 gala card 2', '2026-07-08 250 bus'],
    [['2025-12-17', 'card', 'Sent the winter dinner photo with their daughter in it.']],
  ),
  donor(
    'calloway',
    'Calloway Family Fund',
    'Mr. Calloway',
    'Small family fund. Decides every March.',
    'Would the board like to hear a student read in the fall?',
    ['2018-03-22 5000 any card 6', '2019-03-20 5000 any card 5', '2020-03-25 7500 any call 2', '2021-03-24 7500 bus card 4', '2022-03-23 10000 bus call 1', '2023-03-22 10000 bus visit 6', '2024-03-20 12000 room call 1', '2025-03-19 15000 room visit 5', '2026-03-18 15000 room visit 3'],
    [
      ['2026-06-11', 'call', 'Wants numbers on the reading room before September.'],
      ['2026-01-14', 'email', 'Sent the bus ridership report.'],
    ],
  ),
  donor(
    'trask',
    'Nell Trask',
    'Nell',
    'Runs the bakery on Mill Street. Brings the rolls to every event.',
    'What would it take to bring the bakery back to the winter dinner?',
    ['2016-11-15 250 gala card 4', '2017-11-14 250 gala card 5', '2018-11-13 500 gala card 3', '2019-11-12 500 gala card 6', '2021-11-16 750 gala card 4', '2022-11-15 1000 gala card 9', '2023-11-14 1000 gala card 12', '2024-11-19 1000 gala card 21'],
    [['2025-11-04', 'call', 'Left a message about the winter dinner. No call back.']],
  ),
  donor(
    'nakamura',
    'Priscilla Nakamura',
    'Priscilla',
    'Moved away in 2024 and still follows the book bus.',
    'Can we send you a photo from your old stop?',
    ['2019-06-03 300 bus card 3', '2020-06-08 400 bus card 2', '2021-06-07 500 bus card 4', '2022-06-06 600 bus card 3', '2023-06-05 750 bus card 5', '2024-06-10 750 bus card 8', '2025-04-02 200 any email 9'],
    [],
  ),
  donor(
    'ferris',
    'Ferris and Wong',
    'Ferris and Wong',
    'Law office downtown. Matches what its staff gives.',
    'Should we set up the staff match for the fall now?',
    ['2020-12-15 2000 gala email 1', '2021-12-14 2500 gala card 4', '2022-12-13 2500 gala card 3', '2023-12-12 3000 gala card 2', '2024-12-10 3500 gala card 4', '2025-12-09 4000 gala call 1', '2026-06-04 1500 room card 2'],
    [['2026-06-24', 'email', 'Asked for the staff match form.']],
  ),
  donor(
    'fitch',
    'Ambrose Fitch',
    'Ambrose',
    'Drove the first book bus in 1998.',
    'Would you ride along for the first run of the fall?',
    ['2015-08-04 100 bus card 5', '2016-08-02 100 bus card 6', '2017-08-01 150 bus card 4', '2018-08-07 150 bus card 3', '2019-08-06 200 bus card 4', '2020-08-04 200 bus card 2', '2021-08-03 250 bus card 5', '2022-08-02 250 bus card 3', '2023-08-01 300 bus card 3', '2024-08-06 300 bus card 2', '2025-08-05 350 bus visit 6'],
    [['2026-05-30', 'visit', 'Told the new drivers about the winter of 1999.']],
  ),
  donor(
    'okonjo',
    'Winnie Okonjo-Bell',
    'Winnie',
    'New this year. Heard about us from Marguerite.',
    'What made you pick the reading room?',
    ['2026-06-30 1200 room'],
    [['2026-06-30', 'call', 'Called to ask how to give. Loves picture books.']],
  ),
  donor(
    'ibarra',
    'Tomás Ibarra',
    'Tomás',
    'Coaches Little League next door.',
    'How is the team doing this season?',
    ['2021-05-11 100 any card 3', '2022-05-10 150 any card 4', '2023-05-09 200 any card 2', '2024-05-14 250 any card 3', '2025-05-13 300 room card 4', '2026-05-12 400 room card 2'],
    [['2026-05-14', 'card', 'Team photo in the thank-you card.']],
  ),
];

const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
const short = (value: number) => (value >= 1000 ? \`$\${(value / 1000).toFixed(value % 1000 >= 50 ? 1 : 0)}k\` : \`$\${value}\`);

const totalOf = (gifts: Gift[]) => gifts.reduce((sum, gift) => sum + gift.amount, 0);
const inYear = (gifts: Gift[], year: number) => gifts.filter(gift => gift.date.startsWith(String(year)));
const owedTo = (one: Donor) => one.gifts.find(gift => !gift.thanks);

/** No gift in over a year. */
function isQuiet(one: Donor): boolean {
  return NOW - dayOf(one.gifts[one.gifts.length - 1].date) > 365;
}

function draft(one: Donor, gift: Gift | undefined): string {
  if (!gift) return \`It has been too long since we said hello. The reading room opens in September, and there will be a chair in it for you.\\n\\nCome by any Tuesday. The second graders would love to read to you for once.\`;
  const campaign = campaignOf(gift.campaign);
  const did = campaign.did.replace('{n}', Math.round(gift.amount / campaign.unit).toLocaleString('en-US'));
  const years = Number(gift.date.slice(0, 4)) - Number(one.gifts[0].date.slice(0, 4));
  return \`Your gift of \${money(gift.amount)} \${did}. \${years > 1 ? \`You have been with us for \${years} years, and we notice.\` : 'We are so glad you found us.'}\\n\\nCome see it for yourself. The door is open every afternoon until six.\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#8A2433, #F2A3AC)',
  '--color-text-accent': 'light-dark(#8A2433, #F2A3AC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0C14)',
  '--color-accent-muted': 'light-dark(#F8EBEC, #38202A)',
  '--color-background-body': 'light-dark(#FFFFFF, #151314)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151314)',
  '--color-text-secondary': 'light-dark(#665D5F, #B1A7A9)',
  '--room': 'light-dark(#8A2433, #E8808D)',
  '--bus': 'light-dark(#DB9A34, #E5AE57)',
  '--gala': 'light-dark(#3E7D87, #6DB5C0)',
  '--any': 'light-dark(#A9A4A5, #847D7F)',
  '--owed': 'light-dark(#B3261E, #FF9A90)',
  '--desk': 'light-dark(#EFEAE8, #0E0C0D)',
  '--card': 'light-dark(#FFFDF9, #2A2526)',
  '--card-line': 'light-dark(#E9DFD6, #3F3739)',
} as CSSProperties;

const NO_END = '@media (max-width: 1239px)';
const PHONE = '@media (max-width: 759px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  owed: {color: 'var(--owed)'},

  // ---- donors ----
  find: {position: 'sticky', insetBlockStart: 0, zIndex: 2, display: 'grid', gap: 10, paddingInline: 16, paddingBlockStart: 14, paddingBlockEnd: 10, backgroundColor: 'var(--color-background-body)'},
  donors: {margin: 0, padding: 0, paddingInline: 8, paddingBlockEnd: 24, listStyle: 'none'},
  donor: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 84px',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 10,
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  donorOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  donorName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  spark: {display: 'block', width: 84, height: 30},

  // ---- one donor ----
  record: {maxWidth: 760, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: 24, paddingBlockEnd: 32},
  back: {marginBlockStart: -10, marginBlockEnd: 8, marginInlineStart: -8},
  name: {fontSize: 28, lineHeight: '34px', letterSpacing: '-0.02em'},
  about: {margin: 0, marginBlockStart: 4, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  sums: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 24, rowGap: 6, marginBlockStart: 26},
  sum: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  years: {display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', columnGap: {default: 8, [PHONE]: 4}, marginBlockStart: 10, height: 196, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border-emphasized)'},
  year: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'stretch',
    padding: 0,
    borderWidth: 0,
    borderStartStartRadius: 6,
    borderStartEndRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  yearDim: {opacity: 0.4},
  yearSum: {paddingBlockEnd: 4, fontSize: {default: 13, [PHONE]: 11}, lineHeight: '18px', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap'},
  dollar: {display: {default: 'inline', [PHONE]: 'none'}},
  piece: {display: 'block', marginBlockStart: 1.5, marginInline: 'auto', width: {default: 'min(100%, 40px)', [PHONE]: '100%'}},
  pieceTall: (height: number, color: string) => ({height, backgroundColor: color}),
  pieceTop: {borderStartStartRadius: 5, borderStartEndRadius: 5},
  labels: {display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', columnGap: {default: 8, [PHONE]: 4}, paddingBlockStart: 5, fontSize: 13, lineHeight: '18px', textAlign: 'center', color: 'var(--color-text-secondary)'},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockStart: 12, fontSize: 14, lineHeight: '20px'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7},
  dot: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  fill: (color: string) => ({backgroundColor: color}),
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, marginBlockStart: 28, marginBlockEnd: 4},
  h3: {fontSize: 18, lineHeight: '24px'},
  events: {margin: 0, padding: 0, listStyle: 'none'},
  event: {display: 'grid', gridTemplateColumns: {default: '34px minmax(0, 1fr) auto', [PHONE]: '34px minmax(0, 1fr)'}, columnGap: 12, alignItems: 'start', paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  eventFirst: {borderTopWidth: 0},
  glyph: {display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: '50%', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  glyphGift: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)'},
  eventTitle: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  eventNote: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  eventDate: {gridColumnStart: {default: 3, [PHONE]: 2}, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  // ---- thank-you ----
  desk: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20, backgroundColor: 'var(--desk)'},
  deskInner: {display: 'flex', flexDirection: 'column', flexGrow: 1, width: '100%', maxWidth: {default: 'none', [NO_END]: 696}, marginInline: 'auto'},
  deskTitle: {fontSize: 18, lineHeight: '24px', marginBlockEnd: 2},
  ways: {marginBlockStart: 14, marginBlockEnd: 16},
  card: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    minHeight: 420,
    paddingInline: 28,
    paddingBlockStart: 26,
    paddingBlockEnd: 24,
    borderRadius: 6,
    backgroundColor: 'var(--card)',
    boxShadow: 'var(--shadow-med)',
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontSize: 16,
    lineHeight: '26px',
  },
  crest: {display: 'block', marginInline: 'auto', marginBlockEnd: 20},
  letter: {
    flexGrow: 1,
    width: '100%',
    boxSizing: 'border-box',
    marginBlock: 10,
    marginInline: -8,
    paddingInline: 8,
    paddingBlock: 4,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '26px',
    resize: 'none',
    fieldSizing: 'content',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  letterWide: {width: 'calc(100% + 16px)'},
  sign: {fontStyle: 'italic'},
  signature: {display: 'block', marginBlockStart: 4},
  mail: {minHeight: 0, borderRadius: 12, fontFamily: 'inherit', fontSize: 15, lineHeight: '23px', paddingInline: 20, paddingBlockStart: 6},
  mailLine: {display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr)', paddingBlock: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--card-line)', fontSize: 14, lineHeight: '20px'},
  mailText: {fontSize: 15, lineHeight: '23px', marginBlockStart: 6},
  mailFirst: {marginBlockStart: 14},
  callBig: {fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.01em'},
  call: {minHeight: 0, borderRadius: 12, fontFamily: 'inherit', fontSize: 15, lineHeight: '23px', paddingInline: 22, paddingBlockStart: 20},
  points: {margin: 0, marginBlockStart: 14, padding: 0, listStyle: 'none'},
  point: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', paddingBlock: 9, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--card-line)', textWrap: 'pretty'},
  pointNumber: {fontWeight: 600, color: 'var(--color-text-accent)'},
  send: {marginBlockStart: 16},
  done: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 16, fontSize: 15, lineHeight: '20px', fontWeight: 600},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M14 9.500C12 7.600 9.200 7 6 7.200v12.300c3.200-.200 6 .400 8 2.300 2-1.900 4.800-2.500 8-2.300V7.200c-3.200-.200-6 .400-8 2.300zm0 0v12.300" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The library's crest, printed at the top of the card. */
function Crest() {
  return (
    <svg width="76" height="44" viewBox="0 0 76 44" aria-hidden="true" {...stylex.props(s.crest)}>
      <g fill="none" stroke="var(--color-accent)" strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round">
        <path d="M38 14c-4-4-10-5-17-4.500V34c7-.500 13 .500 17 4.500 4-4 10-5 17-4.500V9.500C48 9 42 10 38 14zM38 14v24.500" />
        <path d="M26 16c3 0 5.500.500 8 2M26 21.500c3 0 5.500.500 8 2M50 16c-3 0-5.500.500-8 2M50 21.500c-3 0-5.500.500-8 2" />
        <path d="M38 2v5M32 4l1.500 3.500M44 4l-1.500 3.500M4 24h10M62 24h10" />
      </g>
    </svg>
  );
}

function Spark({one}: {one: Donor}) {
  const years = YEARS.slice(-8);
  const sums = years.map(year => totalOf(inYear(one.gifts, year)));
  const most = Math.max(...sums);
  return (
    <svg viewBox="0 0 84 30" {...stylex.props(s.spark)} aria-hidden="true">
      {sums.map((sum, i) => {
        const tall = sum === 0 ? 1.5 : Math.max(3, (sum / most) * 28);
        const isOwed = i === 7 && inYear(one.gifts, 2026).some(gift => !gift.thanks);
        return <rect key={years[i]} x={i * 10.7} y={29 - tall} width="8" height={tall} rx={sum === 0 ? 0 : 1.5} fill={isOwed ? 'var(--color-accent)' : sum === 0 ? 'var(--color-border-emphasized)' : 'var(--any)'} />;
      })}
    </svg>
  );
}

function standing(one: Donor): {words: string; isOwed: boolean} {
  const gift = owedTo(one);
  if (gift) {
    const days = NOW - dayOf(gift.date);
    return {words: \`\${short(gift.amount)}, \${days} \${days === 1 ? 'day' : 'days'} without thanks\`, isOwed: true};
  }
  const last = one.gifts[one.gifts.length - 1];
  const months = Math.round((NOW - dayOf(last.date)) / 30.4);
  return {words: months < 1 ? \`\${short(last.amount)} this month\` : \`\${short(last.amount)}, \${months} \${months === 1 ? 'month' : 'months'} ago\`, isOwed: false};
}

const WAY_ICON = {card: MailOpenIcon, call: PhoneIcon, email: MailIcon, visit: CoffeeIcon};
const WAY_DONE: Record<Way, string> = {card: 'by card', call: 'by phone', email: 'by email', visit: 'in person'};
const WAY_TITLE: Record<Way, string> = {card: 'Card', call: 'Call', email: 'Email', visit: 'Visit'};

const CHART = 160;

interface RecordProps {
  one: Donor;
  year: number | null;
  onYear: (year: number | null) => void;
  onBack?: () => void;
}

function DonorRecord({one, year, onYear, onBack}: RecordProps) {
  const sums = YEARS.map(each => totalOf(inYear(one.gifts, each)));
  const most = Math.max(...sums);
  const used = CAMPAIGNS.filter(campaign => one.gifts.some(gift => gift.campaign === campaign.id));
  const events = [...one.gifts.map(gift => ({kind: 'gift' as const, date: gift.date, gift})), ...one.touches.map(touch => ({kind: 'touch' as const, date: touch.date, touch}))]
    .filter(event => (year ? event.date.startsWith(String(year)) : true))
    .sort((a, b) => dayOf(b.date) - dayOf(a.date));
  const shown = year ? events : events.slice(0, 8);

  return (
    <article {...stylex.props(s.record)}>
      {onBack && (
        <div {...stylex.props(s.back)}>
          <Button label="Donors" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />
        </div>
      )}
      <Heading level={2} xstyle={s.name}>
        {one.name}
      </Heading>
      <p {...stylex.props(s.about)}>{one.about}</p>

      <div {...stylex.props(s.sums)}>
        <span {...stylex.props(s.sum)}>
          {money(totalOf(one.gifts))} since {one.gifts[0].date.slice(0, 4)}
        </span>
        <span {...stylex.props(s.note)}>{one.gifts.length === 1 ? 'First gift' : \`\${one.gifts.length} gifts, largest \${money(Math.max(...one.gifts.map(gift => gift.amount)))}\`}</span>
      </div>
      <div {...stylex.props(s.years)} role="group" aria-label="Giving by year">
        {YEARS.map((each, i) => {
          const pieces = CAMPAIGNS.map(campaign => ({campaign, sum: totalOf(inYear(one.gifts, each).filter(gift => gift.campaign === campaign.id))})).filter(piece => piece.sum > 0);
          return (
            <button key={each} type="button" disabled={sums[i] === 0} aria-pressed={year === each} aria-label={\`\${each}, \${money(sums[i])}\`} onClick={() => onYear(year === each ? null : each)} {...stylex.props(s.year, year !== null && year !== each && s.yearDim)}>
              {sums[i] > 0 && <span {...stylex.props(s.yearSum)}>
                  <span {...stylex.props(s.dollar)}>$</span>
                  {short(sums[i]).slice(1)}
                </span>}
              {pieces.map((piece, p) => (
                <span key={piece.campaign.id} {...stylex.props(s.piece, p === 0 && s.pieceTop, s.pieceTall(Math.max(3, (piece.sum / most) * CHART), \`var(--\${piece.campaign.id})\`))} />
              ))}
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.labels)} aria-hidden="true">
        {YEARS.map(each => (
          <span key={each}>’{String(each).slice(2)}</span>
        ))}
      </div>
      <div {...stylex.props(s.keys)}>
        {used.map(campaign => (
          <span key={campaign.id} {...stylex.props(s.key)}>
            <span {...stylex.props(s.dot, s.fill(\`var(--\${campaign.id})\`))} />
            {campaign.name}
          </span>
        ))}
      </div>

      <div {...stylex.props(s.sectionHead)}>
        <Heading level={3} xstyle={s.h3}>
          {year ? \`In \${year}\` : 'Lately'}
        </Heading>
        {year && <Button label="Show every year" variant="ghost" size="sm" onClick={() => onYear(null)} />}
      </div>
      <ul {...stylex.props(s.events)}>
        {shown.map((event, i) => {
          if (event.kind === 'gift') {
            const {gift} = event;
            const days = NOW - dayOf(gift.date);
            return (
              <li key={gift.id} {...stylex.props(s.event, i === 0 && s.eventFirst)}>
                <span {...stylex.props(s.glyph, s.glyphGift)}>
                  <Icon icon={GiftIcon} size="sm" />
                </span>
                <span>
                  <span {...stylex.props(s.eventTitle)}>
                    {money(gift.amount)} for {gift.campaign === 'any' ? 'where it’s needed' : \`the \${campaignOf(gift.campaign).name.toLowerCase()}\`}
                  </span>
                  {gift.thanks ? (
                    <span {...stylex.props(s.eventNote)}>
                      Thanked {WAY_DONE[gift.thanks.way]} {daysWords(gift.thanks.days)}
                    </span>
                  ) : (
                    <span {...stylex.props(s.eventNote, s.owed)}>
                      {days} {days === 1 ? 'day' : 'days'} without thanks
                    </span>
                  )}
                </span>
                <span {...stylex.props(s.eventDate)}>
                  {dateWords(gift.date)}
                  {year ? '' : \`, \${gift.date.slice(0, 4)}\`}
                </span>
              </li>
            );
          }
          const {touch} = event;
          return (
            <li key={touch.id} {...stylex.props(s.event, i === 0 && s.eventFirst)}>
              <span {...stylex.props(s.glyph)}>
                <Icon icon={WAY_ICON[touch.way]} size="sm" />
              </span>
              <span>
                <span {...stylex.props(s.eventTitle)}>{WAY_TITLE[touch.way]}</span>
                <span {...stylex.props(s.eventNote)}>{touch.note}</span>
              </span>
              <span {...stylex.props(s.eventDate)}>
                {dateWords(touch.date)}
                {year ? '' : \`, \${touch.date.slice(0, 4)}\`}
              </span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

interface DeskProps {
  one: Donor;
  /** How this donor was thanked in this session, if they were. */
  sent: Way | null;
  onSend: (way: Way, note: string) => void;
  onUndo: () => void;
}

function Desk({one, sent, onSend, onUndo}: DeskProps) {
  const [gift] = useState(() => owedTo(one));
  const [way, setWay] = useState<'card' | 'call' | 'email'>('card');
  const [words, setWords] = useState(() => draft(one, gift));
  const isSent = sent !== null;
  const shown = isSent && sent !== 'visit' ? sent : way;
  const lead = gift ? \`for \${money(gift.amount)}\` : 'just to say hello';

  return (
    <section {...stylex.props(s.desk)} aria-label="Thank-you">
      <div {...stylex.props(s.deskInner)}>
        <Heading level={2} xstyle={s.deskTitle}>
          {gift ? 'Say thank you' : 'Stay in touch'}
        </Heading>
        <span {...stylex.props(s.note)}>
          To {one.name}, {lead}
        </span>
        <div {...stylex.props(s.ways)}>
          <SegmentedControl label="How to reach them" value={shown} onChange={next => setWay(next as 'card')} layout="fill" isDisabled={isSent}>
            <SegmentedControlItem value="card" label="Card" />
            <SegmentedControlItem value="call" label="Call" />
            <SegmentedControlItem value="email" label="Email" />
          </SegmentedControl>
        </div>

        {shown === 'card' && (
          <div {...stylex.props(s.card)}>
            <Crest />
            <span>Dear {one.dear},</span>
            <textarea aria-label="What the card says" value={words} readOnly={isSent} rows={9} onChange={event => setWords(event.target.value)} {...stylex.props(s.letter, s.letterWide)} />
            <span {...stylex.props(s.sign)}>
              Gratefully,
              <svg width="128" height="38" viewBox="0 0 128 38" role="img" aria-label="Elena Sosa" {...stylex.props(s.signature)}>
                <path d="M17 10C10 5 3 11 9 16c3 2 6 1 7 0-6 1-13 6-9 12 4 5 13-1 16-7 2-5 4-14 1-14s-5 13-2 19c3 4 7-2 9-6 1-4-4-4-4 1s4 7 8 2c1-3 2-5 4-6-2 4-3 7-2 9 1-4 4-8 6-8s-1 8 2 8 5-5 8-8c-5 0-6 7-3 8 3 0 4-7 5-8-1 3-1 8 3 8M90 9c-5-4-13 0-11 5 2 4 11 5 10 11-2 6-13 5-15 1M96 17c-4 0-5 8-1 9 4 0 6-8 2-9 2 3 5 3 7 1-2 4 1 5 0 8-2 2-4 1-4-1M116 17c-5 0-7 8-3 9 3 0 5-7 5-9-1 4-1 9 6 5" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
        )}

        {shown === 'email' && (
          <div {...stylex.props(s.card, s.mail)}>
            <span {...stylex.props(s.mailLine)}>
              <span {...stylex.props(s.note)}>Subject</span>
              {gift ? 'What your gift did' : 'A chair with your name on it'}
            </span>
            <span {...stylex.props(s.mailFirst)}>Dear {one.dear},</span>
            <textarea aria-label="What the email says" value={words} readOnly={isSent} rows={9} onChange={event => setWords(event.target.value)} {...stylex.props(s.letter, s.letterWide, s.mailText)} />
            <span>Gratefully, Elena Sosa</span>
          </div>
        )}

        {shown === 'call' && (
          <div {...stylex.props(s.card, s.call)}>
            <span {...stylex.props(s.callBig)}>{one.phone}</span>
            <ol {...stylex.props(s.points)}>
              {[gift ? \`Thank them for \${money(gift.amount)}.\` : 'Say you were thinking of them.', gift ? \`Say what it did: it \${campaignOf(gift.campaign).did.replace('{n}', Math.round(gift.amount / campaignOf(gift.campaign).unit).toLocaleString('en-US'))}.\` : 'Tell them the reading room opens in September.', \`Ask: \${one.ask}\`].map((point, i) => (
                <li key={point} {...stylex.props(s.point)}>
                  <span {...stylex.props(s.pointNumber)}>{i + 1}</span>
                  {point}
                </li>
              ))}
            </ol>
          </div>
        )}

        {isSent ? (
          <div {...stylex.props(s.done)} role="status">
            {shown === 'call' ? 'Call noted today' : shown === 'card' ? 'Card in today’s mail' : 'Email sent today'}
            <Button label="Undo" variant="secondary" onClick={onUndo} />
          </div>
        ) : (
          <div {...stylex.props(s.send)}>
            <Button
              label={way === 'card' ? 'Print and mail' : way === 'call' ? 'I called them' : 'Send email'}
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={way !== 'call' && words.trim() === ''}
              onClick={() => onSend(way, gift ? \`Thanked them for \${money(gift.amount)}.\` : way === 'call' ? 'Caught up by phone.' : 'Said hello and invited them to the reading room.')}
            />
          </div>
        )}
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function NonprofitDonorStewardship() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [donors, setDonors] = useState(DONORS);
  const [selectedId, setSelectedId] = useState('okafor');
  const [show, setShow] = useState('all');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [sent, setSent] = useState<Record<string, {way: Way; before: Donor}>>({});

  const one = donors.find(two => two.id === selectedId)!;
  const owed = donors.filter(owedTo);
  const quiet = donors.filter(isQuiet);
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return donors.filter(two => (show === 'owed' ? Boolean(owedTo(two)) : show === 'quiet' ? isQuiet(two) : true) && \`\${two.name} \${two.about}\`.toLowerCase().includes(words));
  }, [donors, show, search]);

  const select = (id: string) => {
    setSelectedId(id);
    setYear(null);
    setIsOpen(true);
  };
  const send = (way: Way, note: string) => {
    setSent(all => ({...all, [one.id]: {way, before: one}}));
    setYear(null);
    setDonors(list =>
      list.map(two => {
        if (two.id !== one.id) return two;
        const gift = owedTo(two);
        return {
          ...two,
          gifts: two.gifts.map(each => (each === gift ? {...each, thanks: {way, days: NOW - dayOf(each.date)}} : each)),
          touches: [{id: \`\${two.id}-today\`, date: TODAY, way, note}, ...two.touches],
        };
      }),
    );
  };
  const undo = () => {
    const {before} = sent[one.id];
    setDonors(list => list.map(two => (two.id === one.id ? before : two)));
    setSent(all => {
      const rest = {...all};
      delete rest[one.id];
      return rest;
    });
  };

  const list = (
    <nav aria-label="Donors">
      <div {...stylex.props(s.find)}>
        <TextInput label="Find a donor" isLabelHidden placeholder="Find a donor" startIcon={SearchIcon} value={search} onChange={setSearch} hasClear width="100%" />
        <SegmentedControl label="Show" value={show} onChange={setShow} layout="fill" size="sm">
          <SegmentedControlItem value="all" label="All" />
          <SegmentedControlItem value="owed" label={\`To thank \${owed.length}\`} />
          <SegmentedControlItem value="quiet" label={\`Quiet \${quiet.length}\`} />
        </SegmentedControl>
      </div>
      {shown.length === 0 && <EmptyState isCompact title={search ? 'Nobody by that name' : show === 'owed' ? 'Everyone has been thanked' : 'Nobody has gone quiet'} />}
      <ul {...stylex.props(s.donors)}>
        {shown.map(two => {
          const {words, isOwed} = standing(two);
          return (
            <li key={two.id}>
              <button type="button" aria-current={!isPhone && two.id === selectedId} onClick={() => select(two.id)} {...stylex.props(s.donor, !isPhone && two.id === selectedId && s.donorOn)}>
                <span>
                  <span {...stylex.props(s.donorName)}>{two.name}</span>
                  <span {...stylex.props(s.note, isOwed && s.owed)}>{words}</span>
                </span>
                <Spark one={two} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
  const desk = <Desk key={\`desk-\${one.id}\`} one={one} sent={sent[one.id]?.way ?? null} onSend={send} onUndo={undo} />;
  const isListPage = isPhone && !isOpen;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Logo />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Donors
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {owed.length === 0 ? 'Everyone has been thanked' : \`\${owed.length} \${owed.length === 1 ? 'gift' : 'gifts'} still to thank\`}
                </span>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={340} padding={0} label="Donors">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Donor">
            {isListPage ? (
              list
            ) : (
              <>
                <DonorRecord key={\`record-\${one.id}\`} one={one} year={year} onYear={setYear} onBack={isPhone ? () => setIsOpen(false) : undefined} />
                {!hasEnd && desk}
              </>
            )}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={408} padding={0} label="Thank-you">
              {desk}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};