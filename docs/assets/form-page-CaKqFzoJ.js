var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Form Page: account settings for Lumenroute, a fleet dispatch console.
 *
 * Frame: Layout height="fill". A 56px header holds the brand and breadcrumb;
 * a 232px start panel is a scroll-spy section nav; the content region scrolls
 * a 920px column of label-left / card-right sections. A floating save bar is
 * layered over the scroller and exists only while the form is dirty.
 *
 * Interaction contract:
 * - Every control edits one working copy. The diff against the saved copy
 *   drives the save bar, the per-section "edited" counters and the nav dots.
 * - Save (button or Cmd/Ctrl+S) validates first and jumps to the first bad
 *   field; Discard restores the saved copy; each section can also be reverted
 *   on its own.
 * - Text alerts need a mobile number, so clearing the number disables that
 *   column of the notification matrix.
 *
 * Responsive contract:
 * - >=1024px: section nav panel plus two-column sections (title | card).
 * - 768-1023px: the nav becomes a chip row under the header; sections stay
 *   two-column.
 * - <768px: sections stack, paired fields stack, the save bar spans the
 *   viewport and drops its field list and shortcut hint. Nothing scrolls
 *   sideways except the chip row.
 *
 * Container policy: one card per section; rows inside, never nested cards.
 * Fixture policy: fixed account data, inline SVG artwork, no clock or network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Icon} from '@astryxdesign/core/Icon';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {
  BellIcon,
  CheckIcon,
  CircleAlertIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type SectionId = 'profile' | 'contact' | 'billing' | 'alerts';
type Channel = 'email' | 'push' | 'text';

interface AccountForm {
  firstName: string;
  lastName: string;
  jobTitle: string;
  bio: string;
  cover: string;
  email: string;
  phone: string;
  timezone: string;
  country: string;
  street: string;
  unit: string;
  city: string;
  region: string;
  postal: string;
  alerts: Record<string, boolean>;
}

type TextKey = Exclude<keyof AccountForm, 'alerts'>;

const SAVED_ACCOUNT: AccountForm = {
  firstName: 'Priya',
  lastName: 'Raman',
  jobTitle: 'Dispatch operations lead',
  bio: 'Running dispatch for the Pacific Northwest. Ask me about route coverage and driver onboarding.',
  cover: 'fern',
  email: 'priya.raman@lumenroute.com',
  phone: '+1 503 555 0142',
  timezone: 'pt',
  country: 'us',
  street: '2180 Harrison Street',
  unit: 'Suite 400',
  city: 'Portland',
  region: 'or',
  postal: '97210',
  alerts: {
    'exceptions.email': true,
    'exceptions.push': true,
    'exceptions.text': true,
    'messages.email': false,
    'messages.push': true,
    'messages.text': false,
    'digest.email': true,
    'digest.push': false,
    'digest.text': false,
    'invoices.email': true,
    'invoices.push': false,
    'invoices.text': false,
  },
};

/** Edits recovered from the last visit, so the save bar has something to say. */
const RECOVERED_DRAFT: AccountForm = {
  ...SAVED_ACCOUNT,
  jobTitle: 'Head of dispatch',
  alerts: {...SAVED_ACCOUNT.alerts, 'messages.text': true},
};

const FIELD_META: Record<TextKey, {label: string; section: SectionId}> = {
  firstName: {label: 'First name', section: 'profile'},
  lastName: {label: 'Last name', section: 'profile'},
  jobTitle: {label: 'Job title', section: 'profile'},
  bio: {label: 'Bio', section: 'profile'},
  cover: {label: 'Cover', section: 'profile'},
  email: {label: 'Work email', section: 'contact'},
  phone: {label: 'Mobile number', section: 'contact'},
  timezone: {label: 'Time zone', section: 'contact'},
  country: {label: 'Country', section: 'billing'},
  street: {label: 'Street address', section: 'billing'},
  unit: {label: 'Unit', section: 'billing'},
  city: {label: 'City', section: 'billing'},
  region: {label: 'Region', section: 'billing'},
  postal: {label: 'Postal code', section: 'billing'},
};

const TEXT_KEYS = Object.keys(FIELD_META) as TextKey[];

const SECTIONS: Array<{
  id: SectionId;
  title: string;
  description: string;
  icon: typeof UserIcon;
}> = [
  {
    id: 'profile',
    title: 'Profile',
    description:
      'Drivers see this card when you message them or change a route.',
    icon: UserIcon,
  },
  {
    id: 'contact',
    title: 'Contact',
    description: 'Where we reach you, and the clock your shifts run on.',
    icon: PhoneIcon,
  },
  {
    id: 'billing',
    title: 'Billing address',
    description: 'Printed on invoices from the next billing cycle.',
    icon: MapPinIcon,
  },
  {
    id: 'alerts',
    title: 'Notifications',
    description: 'Pick a channel for each kind of update.',
    icon: BellIcon,
  },
];

const COVERS = [
  {
    id: 'fern',
    label: 'Fern line',
    from: 'light-dark(#CFEBDD, #123F31)',
    ink: 'light-dark(#0B7A5B, #4FD9AC)',
  },
  {
    id: 'harbor',
    label: 'Harbor line',
    from: 'light-dark(#D3E6FA, #14304D)',
    ink: 'light-dark(#1F6FC4, #7DB9F5)',
  },
  {
    id: 'ember',
    label: 'Ember line',
    from: 'light-dark(#FBDFCB, #4A2614)',
    ink: 'light-dark(#C4511A, #F79C67)',
  },
  {
    id: 'slate',
    label: 'Slate line',
    from: 'light-dark(#E0E4E8, #2D3238)',
    ink: 'light-dark(#4E5A66, #B5BFC9)',
  },
];

const TIMEZONES = [
  {value: 'pt', label: 'Pacific Time (Portland)'},
  {value: 'mt', label: 'Mountain Time (Denver)'},
  {value: 'ct', label: 'Central Time (Chicago)'},
  {value: 'et', label: 'Eastern Time (Toronto)'},
  {value: 'gmt', label: 'Greenwich Mean Time (London)'},
];

const COUNTRIES = [
  {value: 'us', label: 'United States'},
  {value: 'ca', label: 'Canada'},
  {value: 'gb', label: 'United Kingdom'},
];

const REGIONS: Record<
  string,
  {label: string; postal: string; options: Array<{value: string; label: string}>}
> = {
  us: {
    label: 'State',
    postal: 'ZIP code',
    options: [
      {value: 'ca', label: 'California'},
      {value: 'co', label: 'Colorado'},
      {value: 'id', label: 'Idaho'},
      {value: 'or', label: 'Oregon'},
      {value: 'wa', label: 'Washington'},
    ],
  },
  ca: {
    label: 'Province',
    postal: 'Postal code',
    options: [
      {value: 'ab', label: 'Alberta'},
      {value: 'bc', label: 'British Columbia'},
      {value: 'on', label: 'Ontario'},
      {value: 'qc', label: 'Quebec'},
    ],
  },
  gb: {
    label: 'Nation',
    postal: 'Postcode',
    options: [
      {value: 'eng', label: 'England'},
      {value: 'sco', label: 'Scotland'},
      {value: 'wal', label: 'Wales'},
    ],
  },
};

const CHANNELS: Array<{id: Channel; label: string}> = [
  {id: 'email', label: 'Email'},
  {id: 'push', label: 'Push'},
  {id: 'text', label: 'Text'},
];

const ALERT_ROWS = [
  {
    id: 'exceptions',
    label: 'Route exceptions',
    detail: 'Late stops, breakdowns, missed scans',
  },
  {
    id: 'messages',
    label: 'Driver messages',
    detail: 'Direct replies and mentions',
  },
  {
    id: 'digest',
    label: 'Weekly digest',
    detail: 'Coverage and on-time rate, every Monday',
  },
  {
    id: 'invoices',
    label: 'Invoices',
    detail: 'Receipts and failed payments',
  },
];

const BIO_LIMIT = 160;
const EMAIL_PATTERN = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

function validate(form: AccountForm): Partial<Record<TextKey, string>> {
  const errors: Partial<Record<TextKey, string>> = {};
  if (form.firstName.trim() === '') errors.firstName = 'Enter your first name.';
  if (form.lastName.trim() === '') errors.lastName = 'Enter your last name.';
  if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'Enter a full address, like name@company.com.';
  }
  if (
    form.phone.trim() !== '' &&
    form.phone.replace(/\\D/g, '').length < 10
  ) {
    errors.phone = 'Include the area code, at least 10 digits.';
  }
  if (form.bio.length > BIO_LIMIT) {
    errors.bio = \`Trim \${form.bio.length - BIO_LIMIT} characters.\`;
  }
  if (form.street.trim() === '') errors.street = 'Enter a street address.';
  if (form.city.trim() === '') errors.city = 'Enter a city.';
  if (form.region === '') errors.region = 'Choose one.';
  if (form.postal.trim() === '') errors.postal = 'Enter a code.';
  return errors;
}

interface Change {
  label: string;
  section: SectionId;
}

function diff(saved: AccountForm, draft: AccountForm): Change[] {
  const changes: Change[] = TEXT_KEYS.filter(
    key => saved[key] !== draft[key],
  ).map(key => FIELD_META[key]);
  for (const row of ALERT_ROWS) {
    for (const channel of CHANNELS) {
      const key = \`\${row.id}.\${channel.id}\`;
      if (saved.alerts[key] !== draft.alerts[key]) {
        changes.push({
          label: \`\${row.label} by \${channel.label.toLowerCase()}\`,
          section: 'alerts',
        });
      }
    }
  }
  return changes;
}

// ============= STYLES =============

/** Brand colors, set on the root so StyleX rules can read them as tokens. */
const BRAND_TOKENS = {
  '--route-brand': 'light-dark(#0B7A5B, #4FD9AC)',
  '--route-edited': 'light-dark(#B45309, #F5B457)',
} as CSSProperties;

const BRAND = 'var(--route-brand)';
const EDITED = 'var(--route-edited)';
const NARROW = '@media (max-width: 767px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const barIn = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(16px) scale(0.98)'},
  to: {opacity: 1, transform: 'translateY(0) scale(1)'},
});

const nudge = stylex.keyframes({
  '0%, 100%': {transform: 'translateX(0)'},
  '25%': {transform: 'translateX(-6px)'},
  '60%': {transform: 'translateX(5px)'},
  '80%': {transform: 'translateX(-2px)'},
});

const styles = stylex.create({
  root: {height: '100dvh', width: '100%', fontSize: 14},
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    height: 56,
    paddingInline: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
  },
  mark: {display: 'block', color: BRAND, flexShrink: 0},
  crumbs: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexGrow: 1,
    minWidth: 0,
    fontSize: 14,
  },
  crumbBrand: {fontWeight: 600},
  crumbSlash: {
    color: 'var(--color-border-emphasized)',
    display: {default: 'inline', [NARROW]: 'none'},
  },
  crumbHere: {
    color: 'var(--color-text-secondary)',
    display: {default: 'inline', [NARROW]: 'none'},
  },
  chipRow: {
    display: 'flex',
    gap: 'var(--spacing-1)',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    paddingInline: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    paddingBlock: 'var(--spacing-6)',
    paddingInline: 'var(--spacing-3)',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 36,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  navItemActive: {
    backgroundColor: {
      default: 'var(--color-overlay-pressed)',
      ':hover': 'var(--color-overlay-pressed)',
    },
    color: 'var(--color-text-primary)',
  },
  navLabel: {flexGrow: 1},
  navDot: {
    width: 6,
    height: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: EDITED,
    flexShrink: 0,
  },
  stage: {position: 'relative', height: '100%', minHeight: 0},
  scroller: {
    height: '100%',
    overflowY: 'auto',
    overflowX: 'hidden',
    scrollBehavior: {default: 'smooth', [REDUCED]: 'auto'},
  },
  column: {
    maxWidth: 920,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-8)', [NARROW]: 'var(--spacing-4)'},
    paddingBlockStart: {
      default: 'var(--spacing-8)',
      [NARROW]: 'var(--spacing-5)',
    },
    paddingBlockEnd: 120,
  },
  intro: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-1)',
    marginBlockEnd: {default: 'var(--spacing-8)', [NARROW]: 'var(--spacing-6)'},
  },
  title: {fontSize: 26, lineHeight: '32px', letterSpacing: '-0.02em'},
  section: {
    display: 'grid',
    gridTemplateColumns: {
      default: '216px minmax(0, 1fr)',
      [NARROW]: 'minmax(0, 1fr)',
    },
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-3)',
    paddingBlockEnd: {
      default: 'var(--spacing-8)',
      [NARROW]: 'var(--spacing-6)',
    },
    scrollMarginTop: 24,
  },
  sectionAside: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 'var(--spacing-1)',
    paddingBlockStart: {default: 'var(--spacing-1)', [NARROW]: 0},
  },
  sectionTitle: {fontSize: 15, lineHeight: '22px', fontWeight: 600},
  edited: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 'var(--spacing-1)',
    fontSize: 13,
    lineHeight: '20px',
    color: EDITED,
  },
  revert: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'underline',
    textUnderlineOffset: 3,
    textDecorationColor: {
      default: 'var(--color-border-emphasized)',
      ':hover': 'currentColor',
    },
    cursor: 'pointer',
    borderRadius: 4,
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  card: {
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-card)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
  },
  cardBody: {
    padding: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
  },
  pair: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      [NARROW]: 'minmax(0, 1fr)',
    },
    alignItems: 'start',
    gap: 'var(--spacing-4)',
  },
  pairWide: {
    gridTemplateColumns: {
      default: 'minmax(0, 2fr) minmax(0, 1fr)',
      [NARROW]: 'minmax(0, 1fr)',
    },
  },
  pairKeep: {gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'},
  counter: {
    marginBlockStart: 6,
    textAlign: 'end',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  counterOver: {color: 'var(--color-text-error)'},

  // Profile card
  cover: {
    position: 'relative',
    height: 92,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  coverTone: (background: string, ink: string) => ({
    backgroundColor: background,
    color: ink,
  }),
  coverArt: {display: 'block', width: '100%', height: '100%'},
  swatches: {
    position: 'absolute',
    insetBlockStart: 'var(--spacing-3)',
    insetInlineEnd: 'var(--spacing-3)',
    display: 'flex',
    gap: 2,
    padding: 3,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-low)',
  },
  swatch: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 24, [NARROW]: 32},
    height: {default: 24, [NARROW]: 32},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 'var(--radius-full)',
    transitionProperty: 'box-shadow',
    transitionDuration: '150ms',
  },
  swatchTone: (ink: string) => ({backgroundColor: ink}),
  swatchOn: (ink: string) => ({
    boxShadow: \`0 0 0 2px var(--color-background-popover), 0 0 0 4px \${ink}\`,
  }),
  identity: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 'var(--spacing-3)',
    marginBlockStart: -22,
    paddingInline: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
    position: 'relative',
  },
  avatarRing: {
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-card)',
    padding: 3,
    flexShrink: 0,
  },
  identityText: {minWidth: 0, paddingBlockEnd: 2},
  identityName: {
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  identityTitle: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  // Notification matrix
  matrix: {
    width: '100%',
    borderCollapse: 'collapse',
    tableLayout: 'fixed',
  },
  matrixLabelCol: {width: 'auto'},
  matrixCol: {width: {default: 76, [NARROW]: 58}},
  matrixHead: {
    height: 40,
    padding: 0,
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    textAlign: 'center',
  },
  matrixHeadFirst: {
    textAlign: 'start',
    paddingInlineStart: {
      default: 'var(--spacing-5)',
      [NARROW]: 'var(--spacing-4)',
    },
  },
  matrixRow: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  matrixLabel: {
    paddingBlock: 12,
    paddingInlineStart: {
      default: 'var(--spacing-5)',
      [NARROW]: 'var(--spacing-4)',
    },
    paddingInlineEnd: 'var(--spacing-2)',
    textAlign: 'start',
    fontWeight: 400,
  },
  matrixName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 500},
  matrixDetail: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  matrixCell: {padding: 0, textAlign: 'center', verticalAlign: 'middle'},
  matrixBox: {display: 'inline-flex', justifyContent: 'center'},

  // Floating save bar
  barDock: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-3)'},
    display: 'flex',
    justifyContent: 'center',
    paddingInline: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-3)'},
    pointerEvents: 'none',
  },
  bar: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    boxSizing: 'border-box',
    width: {default: 'auto', [NARROW]: '100%'},
    minWidth: {default: 520, [NARROW]: 0},
    maxWidth: 640,
    minHeight: 56,
    paddingBlock: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: barIn, [REDUCED]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1.1)',
    animationFillMode: 'both',
  },
  barNudge: {
    animationName: {default: nudge, [REDUCED]: 'none'},
    animationDuration: '320ms',
  },
  barDot: {
    width: 8,
    height: 8,
    borderRadius: 'var(--radius-full)',
    backgroundColor: EDITED,
    flexShrink: 0,
  },
  barText: {flexGrow: 1, minWidth: 0},
  barTitle: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  barDetail: {
    display: {default: 'block', [NARROW]: 'none'},
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  barActions: {display: 'flex', gap: 'var(--spacing-2)', flexShrink: 0},
  barShortcut: {display: {default: 'inline-flex', [NARROW]: 'none'}},
});

// ============= PIECES =============

function RouteMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...stylex.props(styles.mark)}>
      <path
        d="M5 19V10a4 4 0 0 1 4-4h2.5a4 4 0 0 1 4 4v4a4 4 0 0 0 3.5 4"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="5" cy="19" r="2.6" fill="currentColor" />
      <circle
        cx="19"
        cy="5.5"
        r="2.6"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

/** Transit-map artwork; strokes inherit the chosen line color. */
function CoverArt() {
  return (
    <svg
      viewBox="0 0 600 92"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
      {...stylex.props(styles.coverArt)}>
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M-10 70H150L200 20H352L396 64H620"
          strokeWidth="5"
          opacity="0.9"
        />
        <path d="M-10 30H96L160 94" strokeWidth="5" opacity="0.28" />
        <path d="M250 100V58L290 -8" strokeWidth="5" opacity="0.28" />
        <path d="M430 -8V28L486 92" strokeWidth="5" opacity="0.28" />
      </g>
      <g fill="var(--color-background-card)" stroke="currentColor" strokeWidth="3">
        <circle cx="126" cy="70" r="5.5" />
        <circle cx="222" cy="20" r="5.5" />
        <circle cx="332" cy="20" r="5.5" />
        <circle cx="440" cy="64" r="5.5" />
      </g>
    </svg>
  );
}

function FormSection({
  id,
  changeCount,
  onRevert,
  children,
}: {
  id: SectionId;
  changeCount: number;
  onRevert: () => void;
  children: ReactNode;
}) {
  const meta = SECTIONS.find(section => section.id === id) ?? SECTIONS[0];
  return (
    <section
      data-section={id}
      aria-labelledby={\`section-\${id}\`}
      {...stylex.props(styles.section)}>
      <div {...stylex.props(styles.sectionAside)}>
        <Heading level={2} id={\`section-\${id}\`} xstyle={styles.sectionTitle}>
          {meta.title}
        </Heading>
        <Text type="supporting" color="secondary">
          {meta.description}
        </Text>
        {changeCount > 0 && (
          <span {...stylex.props(styles.edited)}>
            <span aria-hidden="true" {...stylex.props(styles.navDot)} />
            {changeCount} edited
            <button
              type="button"
              onClick={onRevert}
              aria-label={\`Revert \${meta.title.toLowerCase()} edits\`}
              {...stylex.props(styles.revert)}>
              Revert
            </button>
          </span>
        )}
      </div>
      <div {...stylex.props(styles.card)}>{children}</div>
    </section>
  );
}

// ============= PAGE =============

type SaveState = 'idle' | 'saving' | 'saved';

export default function FormPageTemplate() {
  const [saved, setSaved] = useState(SAVED_ACCOUNT);
  const [draft, setDraft] = useState(RECOVERED_DRAFT);
  const [touched, setTouched] = useState<ReadonlySet<TextKey>>(new Set());
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [rejections, setRejections] = useState(0);
  const [active, setActive] = useState<SectionId>('profile');
  const scrollerRef = useRef<HTMLDivElement>(null);
  const hasSideNav = useMediaQuery('(min-width: 1024px)');

  const changes = useMemo(() => diff(saved, draft), [saved, draft]);
  const errors = useMemo(() => validate(draft), [draft]);
  const visibleErrorCount = [...touched].filter(key => errors[key]).length;
  const isDirty = changes.length > 0;
  const countFor = (id: SectionId) =>
    changes.filter(change => change.section === id).length;

  useEffect(() => {
    if (saveState === 'idle') return undefined;
    const timer = setTimeout(
      () => {
        if (saveState === 'saving') {
          setSaved(draft);
          setSaveState('saved');
        } else {
          setSaveState('idle');
        }
      },
      saveState === 'saving' ? 700 : 2200,
    );
    return () => clearTimeout(timer);
  }, [saveState, draft]);

  const set = <K extends TextKey>(key: K, value: string) => {
    setDraft(current => ({...current, [key]: value}));
    if (saveState === 'saved') setSaveState('idle');
  };

  const touch = (key: TextKey) =>
    setTouched(current => new Set(current).add(key));

  /** Shared props for a text field: value, change, blur and error status. */
  const bind = (key: TextKey) => ({
    value: draft[key],
    onChange: (value: string) => set(key, value),
    onBlur: () => touch(key),
    status:
      touched.has(key) && errors[key]
        ? ({type: 'error', message: errors[key]} as const)
        : undefined,
  });

  const goTo = (id: SectionId) => {
    const scroller = scrollerRef.current;
    const target = scroller?.querySelector<HTMLElement>(
      \`[data-section="\${id}"]\`,
    );
    if (scroller && target) {
      scroller.scrollTo({
        top: id === 'profile' ? 0 : target.offsetTop - 24,
      });
    }
  };

  const trackSection = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const isAtEnd =
      scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
    let next: SectionId = 'profile';
    for (const node of scroller.querySelectorAll<HTMLElement>(
      '[data-section]',
    )) {
      if (isAtEnd || node.offsetTop <= scroller.scrollTop + 120) {
        next = node.dataset.section as SectionId;
      }
    }
    setActive(next);
  };

  const save = () => {
    if (!isDirty || saveState === 'saving') return;
    const invalid = TEXT_KEYS.filter(key => errors[key]);
    if (invalid.length > 0) {
      setTouched(new Set([...touched, ...invalid]));
      setRejections(count => count + 1);
      goTo(FIELD_META[invalid[0]].section);
      return;
    }
    setSaveState('saving');
  };

  const discard = () => {
    setDraft(saved);
    setTouched(new Set());
  };

  const revertSection = (id: SectionId) => {
    const keys = TEXT_KEYS.filter(key => FIELD_META[key].section === id);
    setDraft(current => {
      const next = {...current};
      for (const key of keys) next[key] = saved[key];
      if (id === 'alerts') next.alerts = saved.alerts;
      return next;
    });
    setTouched(new Set([...touched].filter(key => !keys.includes(key))));
  };

  useHotkeys([
    {
      keys: 'mod+s',
      allowInInputs: true,
      onPress: event => {
        event.preventDefault();
        save();
      },
    },
  ]);

  const cover = COVERS.find(item => item.id === draft.cover) ?? COVERS[0];
  const region = REGIONS[draft.country];
  const fullName = \`\${draft.firstName} \${draft.lastName}\`.trim();
  const canText = draft.phone.trim() !== '' && !errors.phone;

  const nav = SECTIONS.map(section => {
    const count = countFor(section.id);
    return (
      <button
        key={section.id}
        type="button"
        aria-current={active === section.id ? 'location' : undefined}
        onClick={() => goTo(section.id)}
        {...stylex.props(
          styles.navItem,
          active === section.id && styles.navItemActive,
        )}>
        {hasSideNav && <Icon icon={section.icon} size="sm" color="inherit" />}
        <span {...stylex.props(styles.navLabel)}>{section.title}</span>
        {count > 0 && (
          <span
            role="img"
            aria-label={\`\${count} edited\`}
            {...stylex.props(styles.navDot)}
          />
        )}
      </button>
    );
  });

  return (
    <div style={BRAND_TOKENS} {...stylex.props(styles.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(styles.header)}>
              <RouteMark />
              <div {...stylex.props(styles.crumbs)}>
                <span {...stylex.props(styles.crumbBrand)}>Lumenroute</span>
                <span aria-hidden="true" {...stylex.props(styles.crumbSlash)}>
                  /
                </span>
                <span {...stylex.props(styles.crumbHere)}>Account settings</span>
              </div>
              <Avatar name={\`\${saved.firstName} \${saved.lastName}\`} size={32} />
            </div>
            {!hasSideNav && (
              <nav aria-label="Settings sections" {...stylex.props(styles.chipRow)}>
                {nav}
              </nav>
            )}
          </LayoutHeader>
        }
        start={
          hasSideNav ? (
            <LayoutPanel hasDivider padding={0} width={232}>
              <nav aria-label="Settings sections" {...stylex.props(styles.nav)}>
                {nav}
              </nav>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(styles.stage)}>
              <div
                ref={scrollerRef}
                onScroll={trackSection}
                {...stylex.props(styles.scroller)}>
                <div {...stylex.props(styles.column)}>
                  <div {...stylex.props(styles.intro)}>
                    <Heading level={1} xstyle={styles.title}>
                      Account settings
                    </Heading>
                    <Text color="secondary">
                      Signed in as {saved.email}
                    </Text>
                  </div>

                  <FormSection
                    id="profile"
                    changeCount={countFor('profile')}
                    onRevert={() => revertSection('profile')}>
                    <div
                      {...stylex.props(
                        styles.cover,
                        styles.coverTone(cover.from, cover.ink),
                      )}>
                      <CoverArt />
                      <div
                        role="radiogroup"
                        aria-label="Cover color"
                        {...stylex.props(styles.swatches)}>
                        {COVERS.map(item => (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={item.id === draft.cover}
                            aria-label={item.label}
                            onClick={() => set('cover', item.id)}
                            {...stylex.props(styles.swatch)}>
                            <span
                              {...stylex.props(
                                styles.swatchDot,
                                styles.swatchTone(item.ink),
                                item.id === draft.cover &&
                                  styles.swatchOn(item.ink),
                              )}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div {...stylex.props(styles.identity)}>
                      <span {...stylex.props(styles.avatarRing)}>
                        <Avatar name={fullName || 'New user'} size={64} />
                      </span>
                      <div aria-live="polite" {...stylex.props(styles.identityText)}>
                        <div {...stylex.props(styles.identityName)}>
                          {fullName || 'Your name'}
                        </div>
                        <div {...stylex.props(styles.identityTitle)}>
                          {draft.jobTitle || 'Job title'}
                        </div>
                      </div>
                    </div>
                    <div {...stylex.props(styles.cardBody)}>
                      <FormLayout>
                        <div {...stylex.props(styles.pair)}>
                          <TextInput
                            label="First name"
                            size="lg"
                            autoComplete="given-name"
                            {...bind('firstName')}
                          />
                          <TextInput
                            label="Last name"
                            size="lg"
                            autoComplete="family-name"
                            {...bind('lastName')}
                          />
                        </div>
                        <TextInput
                          label="Job title"
                          size="lg"
                          autoComplete="organization-title"
                          {...bind('jobTitle')}
                        />
                        <div>
                          <TextArea label="Bio" rows={3} {...bind('bio')} />
                          <div
                            {...stylex.props(
                              styles.counter,
                              draft.bio.length > BIO_LIMIT && styles.counterOver,
                            )}>
                            {draft.bio.length}/{BIO_LIMIT}
                          </div>
                        </div>
                      </FormLayout>
                    </div>
                  </FormSection>

                  <FormSection
                    id="contact"
                    changeCount={countFor('contact')}
                    onRevert={() => revertSection('contact')}>
                    <div {...stylex.props(styles.cardBody)}>
                      <FormLayout>
                        <TextInput
                          label="Work email"
                          type="email"
                          size="lg"
                          autoComplete="email"
                          {...bind('email')}
                        />
                        <div {...stylex.props(styles.pair)}>
                          <TextInput
                            label="Mobile number"
                            size="lg"
                            isOptional
                            autoComplete="tel"
                            {...bind('phone')}
                          />
                          <Selector
                            label="Time zone"
                            size="lg"
                            options={TIMEZONES}
                            value={draft.timezone}
                            onChange={value => set('timezone', value)}
                          />
                        </div>
                      </FormLayout>
                    </div>
                  </FormSection>

                  <FormSection
                    id="billing"
                    changeCount={countFor('billing')}
                    onRevert={() => revertSection('billing')}>
                    <div {...stylex.props(styles.cardBody)}>
                      <FormLayout>
                        <Selector
                          label="Country"
                          size="lg"
                          options={COUNTRIES}
                          value={draft.country}
                          onChange={value => {
                            set('country', value);
                            set(
                              'region',
                              value === saved.country ? saved.region : '',
                            );
                          }}
                        />
                        <div {...stylex.props(styles.pair, styles.pairWide)}>
                          <TextInput
                            label="Street address"
                            size="lg"
                            autoComplete="address-line1"
                            {...bind('street')}
                          />
                          <TextInput
                            label="Unit"
                            size="lg"
                            isOptional
                            autoComplete="address-line2"
                            {...bind('unit')}
                          />
                        </div>
                        <TextInput
                          label="City"
                          size="lg"
                          autoComplete="address-level2"
                          {...bind('city')}
                        />
                        <div {...stylex.props(styles.pair, styles.pairKeep)}>
                          <Selector
                            label={region.label}
                            size="lg"
                            options={region.options}
                            placeholder="Choose"
                            value={draft.region || undefined}
                            onChange={value => set('region', value)}
                            status={bind('region').status}
                          />
                          <TextInput
                            label={region.postal}
                            size="lg"
                            autoComplete="postal-code"
                            {...bind('postal')}
                          />
                        </div>
                      </FormLayout>
                    </div>
                  </FormSection>

                  <FormSection
                    id="alerts"
                    changeCount={countFor('alerts')}
                    onRevert={() => revertSection('alerts')}>
                    <table {...stylex.props(styles.matrix)}>
                      <colgroup>
                        <col {...stylex.props(styles.matrixLabelCol)} />
                        {CHANNELS.map(channel => (
                          <col key={channel.id} {...stylex.props(styles.matrixCol)} />
                        ))}
                      </colgroup>
                      <thead>
                        <tr>
                          <th
                            scope="col"
                            {...stylex.props(
                              styles.matrixHead,
                              styles.matrixHeadFirst,
                            )}>
                            Update
                          </th>
                          {CHANNELS.map(channel => (
                            <th
                              key={channel.id}
                              scope="col"
                              {...stylex.props(styles.matrixHead)}>
                              {channel.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {ALERT_ROWS.map(row => (
                          <tr key={row.id} {...stylex.props(styles.matrixRow)}>
                            <th scope="row" {...stylex.props(styles.matrixLabel)}>
                              <span {...stylex.props(styles.matrixName)}>
                                {row.label}
                              </span>
                              <span {...stylex.props(styles.matrixDetail)}>
                                {row.detail}
                              </span>
                            </th>
                            {CHANNELS.map(channel => {
                              const key = \`\${row.id}.\${channel.id}\`;
                              const isBlocked =
                                channel.id === 'text' && !canText;
                              return (
                                <td
                                  key={channel.id}
                                  {...stylex.props(styles.matrixCell)}>
                                  <span {...stylex.props(styles.matrixBox)}>
                                    <CheckboxInput
                                      label={\`\${row.label} by \${channel.label.toLowerCase()}\`}
                                      isLabelHidden
                                      value={draft.alerts[key] && !isBlocked}
                                      isDisabled={isBlocked}
                                      disabledMessage={
                                        isBlocked
                                          ? 'Add a mobile number to get texts'
                                          : undefined
                                      }
                                      onChange={checked =>
                                        setDraft(current => ({
                                          ...current,
                                          alerts: {
                                            ...current.alerts,
                                            [key]: checked,
                                          },
                                        }))
                                      }
                                    />
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </FormSection>
                </div>
              </div>

              <div {...stylex.props(styles.barDock)}>
                {(isDirty || saveState === 'saved') && (
                  <div
                    key={\`bar-\${rejections}\`}
                    role="region"
                    aria-label="Unsaved changes"
                    {...stylex.props(
                      styles.bar,
                      rejections > 0 && styles.barNudge,
                    )}>
                    {!isDirty ? (
                      <Icon icon={CheckIcon} size="sm" color="success" />
                    ) : visibleErrorCount > 0 ? (
                      <Icon icon={CircleAlertIcon} size="sm" color="error" />
                    ) : (
                      <span aria-hidden="true" {...stylex.props(styles.barDot)} />
                    )}
                    <div {...stylex.props(styles.barText)}>
                      <div {...stylex.props(styles.barTitle)}>
                        {!isDirty
                          ? 'Changes saved'
                          : visibleErrorCount > 0
                            ? \`Fix \${visibleErrorCount} \${visibleErrorCount === 1 ? 'field' : 'fields'} to save\`
                            : \`\${changes.length} unsaved \${changes.length === 1 ? 'change' : 'changes'}\`}
                      </div>
                      {isDirty && (
                        <div {...stylex.props(styles.barDetail)}>
                          {(visibleErrorCount > 0
                            ? TEXT_KEYS.filter(
                                key => touched.has(key) && errors[key],
                              ).map(key => FIELD_META[key].label)
                            : changes.map(change => change.label)
                          ).join(', ')}
                        </div>
                      )}
                    </div>
                    {isDirty && (
                      <div {...stylex.props(styles.barActions)}>
                        <Button
                          label="Discard"
                          variant="ghost"
                          isDisabled={saveState === 'saving'}
                          onClick={discard}
                        />
                        <Button
                          label="Save"
                          variant="primary"
                          isLoading={saveState === 'saving'}
                          onClick={save}
                        />
                        <span {...stylex.props(styles.barShortcut)}>
                          <VisuallyHidden>Shortcut</VisuallyHidden>
                          <Kbd keys="mod+s" />
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <VisuallyHidden role="status">
                {saveState === 'saved' ? 'Changes saved' : ''}
              </VisuallyHidden>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};