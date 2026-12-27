var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Form Wizard: workspace setup for Terrace, a project workspace product.
 *
 * Frame: Layout height="fill" with three regions. A 288px start panel holds
 * the brand and a vertical progress rail that doubles as a running summary of
 * the answers; the content region holds one step in a 560px column above a
 * pinned Back / Continue bar; a 400px end panel previews the workspace and
 * its monthly bill as the answers change.
 *
 * Interaction contract:
 * - One step at a time. Continue validates the current step, finished steps
 *   are buttons, and steps ahead stay locked until reached once.
 * - Editing from Review returns to Review on Continue, not to the next step.
 * - Seats come from the invite list, so inviting people changes the bill and
 *   rules out the plan that caps members.
 * - The template opens on the Plan step, as if setup were resumed, so done,
 *   current and upcoming states are all on screen.
 *
 * Responsive contract:
 * - >=1200px: rail, step and preview.
 * - 900-1199px: rail and step; the bar shows the running total instead.
 * - <900px: the rail collapses to a segmented bar under the header; option
 *   cards and fields stack; the pinned bar stays reachable.
 *
 * Container policy: options are cards because they are choices; everything
 * else is rows on the page surface.
 * Fixture policy: fixed answers, prices and regions; no clock or network.
 */

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {FieldStatus} from '@astryxdesign/core/FieldStatus';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {InputGroup, InputGroupText} from '@astryxdesign/core/InputGroup';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  FolderIcon,
  InboxIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type StepId = 'workspace' | 'team' | 'plan' | 'review';
type Billing = 'monthly' | 'yearly';

const STEPS: Array<{id: StepId; label: string; title: string; hint: string}> = [
  {
    id: 'workspace',
    label: 'Workspace',
    title: 'Name your workspace',
    hint: 'You can rename it later. The data region is permanent.',
  },
  {
    id: 'team',
    label: 'Team',
    title: 'Invite your team',
    hint: 'Invites go out when the workspace is created.',
  },
  {
    id: 'plan',
    label: 'Plan',
    title: 'Choose a plan',
    hint: 'Change or cancel any time from billing settings.',
  },
  {
    id: 'review',
    label: 'Review',
    title: 'Check the details',
    hint: 'Nothing is created or charged until you confirm.',
  },
];

const REGIONS = [
  {id: 'us-west', label: 'US West', place: 'Oregon', latency: 18},
  {id: 'us-east', label: 'US East', place: 'Virginia', latency: 64},
  {id: 'eu-central', label: 'EU Central', place: 'Frankfurt', latency: 142},
  {id: 'ap-southeast', label: 'Asia Pacific', place: 'Singapore', latency: 171},
];

const TINTS = [
  {id: 'cobalt', label: 'Cobalt', color: 'light-dark(#2F5BEA, #7F9DFF)'},
  {id: 'moss', label: 'Moss', color: 'light-dark(#2E7D4F, #6CCB93)'},
  {id: 'clay', label: 'Clay', color: 'light-dark(#B4532A, #F0986F)'},
  {id: 'plum', label: 'Plum', color: 'light-dark(#8B3A72, #DF8FC6)'},
  {id: 'ink', label: 'Ink', color: 'light-dark(#38424E, #A9B4C0)'},
];

interface Plan {
  id: string;
  label: string;
  summary: string;
  price: Record<Billing, number>;
  features: string[];
  seatCap?: number;
}

const PLANS: Plan[] = [
  {
    id: 'starter',
    label: 'Starter',
    summary: 'For a small team trying things out',
    price: {monthly: 0, yearly: 0},
    features: ['Up to 5 people', '3 projects'],
    seatCap: 5,
  },
  {
    id: 'growth',
    label: 'Growth',
    summary: 'For teams running real projects',
    price: {monthly: 25, yearly: 20},
    features: ['Unlimited projects', 'Integrations', 'Guest access'],
  },
  {
    id: 'scale',
    label: 'Scale',
    summary: 'For companies with security reviews',
    price: {monthly: 50, yearly: 40},
    features: ['Single sign-on', 'Audit log export', '99.9% uptime SLA'],
  },
];

const ADDONS = [
  {
    id: 'sso',
    label: 'Single sign-on',
    detail: 'Okta, Entra ID or Google',
    perSeat: 3,
    includedIn: 'scale',
  },
  {
    id: 'audit',
    label: 'Audit log export',
    detail: 'Stream events to your own storage',
    perSeat: 2,
    includedIn: 'scale',
  },
];

const ROLES = [
  {value: 'admin', label: 'Admin'},
  {value: 'member', label: 'Member'},
  {value: 'guest', label: 'Guest'},
];

interface Invite {
  email: string;
  role: string;
}

interface Answers {
  name: string;
  slug: string;
  tint: string;
  region: string;
  invites: Invite[];
  plan: string;
  billing: Billing;
  addons: string[];
}

const RESUMED: Answers = {
  name: 'Northwind Robotics',
  slug: 'northwind',
  tint: 'cobalt',
  region: 'us-west',
  invites: [
    {email: 'amara.diallo@northwind.dev', role: 'admin'},
    {email: 'felix.tran@northwind.dev', role: 'member'},
    {email: 'rosa.marchetti@northwind.dev', role: 'member'},
  ],
  plan: 'growth',
  billing: 'yearly',
  addons: ['audit'],
};

const BLANK: Answers = {
  name: '',
  slug: '',
  tint: 'cobalt',
  region: 'us-west',
  invites: [],
  plan: 'starter',
  billing: 'monthly',
  addons: [],
};

const OWNER = {name: 'Noor Haddad', email: 'noor.haddad@northwind.dev'};
const TAKEN_SLUGS = ['acme', 'terrace', 'studio'];
const EMAIL_PATTERN = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);

/** 'amara.diallo@…' becomes 'Amara Diallo'. */
const nameFromEmail = (email: string) =>
  email
    .split('@')[0]
    .split(/[._-]/)
    .filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join(' ');

const plural = (count: number, one: string, many: string) =>
  \`\${count} \${count === 1 ? one : many}\`;

function stepErrors(step: StepId, answers: Answers): Record<string, string> {
  const errors: Record<string, string> = {};
  if (step === 'workspace') {
    if (answers.name.trim() === '') errors.name = 'Give the workspace a name.';
    if (answers.slug === '') {
      errors.slug = 'Pick a web address.';
    } else if (!SLUG_PATTERN.test(answers.slug)) {
      errors.slug = 'Use lowercase letters, numbers and hyphens.';
    } else if (TAKEN_SLUGS.includes(answers.slug)) {
      errors.slug = \`terrace.app/\${answers.slug} is taken. Try \${answers.slug}-team.\`;
    }
  }
  if (step === 'plan') {
    const plan = PLANS.find(item => item.id === answers.plan);
    if (plan?.seatCap && answers.invites.length + 1 > plan.seatCap) {
      errors.plan = \`\${plan.label} holds \${plan.seatCap} people and you have \${answers.invites.length + 1}. Pick a larger plan or remove an invite.\`;
    }
  }
  return errors;
}

interface BillLine {
  label: string;
  detail: string;
  amount: number;
}

function billFor(answers: Answers) {
  const plan = PLANS.find(item => item.id === answers.plan) ?? PLANS[0];
  const seats = answers.invites.length + 1;
  const price = plan.price[answers.billing];
  const lines: BillLine[] = [
    {
      label: \`\${plan.label} plan\`,
      detail: \`\${plural(seats, 'seat', 'seats')} at $\${price}\`,
      amount: seats * price,
    },
  ];
  for (const addon of ADDONS) {
    if (addon.includedIn === plan.id) {
      lines.push({label: addon.label, detail: 'Included', amount: 0});
    } else if (answers.addons.includes(addon.id)) {
      lines.push({
        label: addon.label,
        detail: \`\${plural(seats, 'seat', 'seats')} at $\${addon.perSeat}\`,
        amount: seats * addon.perSeat,
      });
    }
  }
  return {
    plan,
    seats,
    lines,
    total: lines.reduce((sum, line) => sum + line.amount, 0),
  };
}

// ============= STYLES =============

/** Brand color, set on the root so StyleX rules can read it as a token. */
const BRAND_TOKENS = {
  '--terrace-brand': 'light-dark(#2F5BEA, #7F9DFF)',
  '--terrace-brand-soft':
    'light-dark(rgba(47, 91, 234, 0.08), rgba(127, 157, 255, 0.14))',
  '--terrace-on-brand': 'light-dark(#FFFFFF, #0E1530)',
} as CSSProperties;

const BRAND = 'var(--terrace-brand)';
const BRAND_SOFT = 'var(--terrace-brand-soft)';
const ON_BRAND = 'var(--terrace-on-brand)';
const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const stepIn = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(8px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const styles = stylex.create({
  root: {height: '100dvh', width: '100%', fontSize: 14},
  brandRow: {display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600},
  mark: {display: 'block', color: BRAND, flexShrink: 0},

  // Header (narrow only)
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingInline: 'var(--spacing-4)',
  },
  segments: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 4,
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-3)',
  },
  segment: {
    height: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  segmentOn: {backgroundColor: BRAND},

  // Rail
  rail: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
    padding: 'var(--spacing-5)',
  },
  railSteps: {
    listStyle: 'none',
    marginBlock: 0,
    marginInline: -8,
    paddingInline: 0,
    paddingBlockStart: 'var(--spacing-8)',
    display: 'flex',
    flexDirection: 'column',
  },
  railStep: {position: 'relative'},
  railLine: {
    position: 'absolute',
    insetInlineStart: 19,
    insetBlockStart: 38,
    insetBlockEnd: -10,
    width: 2,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
    overflow: 'hidden',
  },
  railFill: {
    display: 'block',
    height: '100%',
    backgroundColor: BRAND,
    transformOrigin: 'top',
    transform: 'scaleY(0)',
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.2, 1)',
  },
  railFillOn: {transform: 'scaleY(1)'},
  railButton: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 64,
    boxSizing: 'border-box',
    padding: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  railButtonLive: {
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--color-overlay-hover)',
    },
  },
  railNode: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    boxSizing: 'border-box',
    flexShrink: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-body)',
    fontSize: 12,
    fontWeight: 600,
    lineHeight: 1,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  railNodeDone: {borderColor: BRAND, backgroundColor: BRAND, color: ON_BRAND},
  railNodeNow: {
    borderColor: BRAND,
    color: BRAND,
    boxShadow: \`0 0 0 4px \${BRAND_SOFT}\`,
  },
  railText: {minWidth: 0, paddingBlockStart: 2},
  railLabel: {display: 'block', lineHeight: '20px', fontWeight: 600},
  railLabelIdle: {color: 'var(--color-text-secondary)', fontWeight: 500},
  railAnswer: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  railFoot: {marginBlockStart: 'auto', marginInlineStart: -12},

  // Step column
  form: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroller: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
  },
  column: {
    maxWidth: 592,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: 'var(--spacing-4)',
    paddingBlockStart: {default: 72, [NARROW]: 'var(--spacing-6)'},
    paddingBlockEnd: 'var(--spacing-8)',
    animationName: {default: stepIn, [REDUCED]: 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'ease-out',
  },
  stepHead: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-1)',
    marginBlockEnd: 'var(--spacing-6)',
  },
  stepTitle: {
    fontSize: {default: 28, [NARROW]: 24},
    lineHeight: {default: '34px', [NARROW]: '30px'},
    letterSpacing: '-0.02em',
    outline: 'none',
  },
  actions: {
    flexShrink: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
  },
  actionsInner: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    maxWidth: 592,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-3)',
  },
  actionsTotal: {
    marginInlineStart: 'auto',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  actionsPush: {marginInlineStart: 'auto'},
  actionsBack: {marginInlineStart: -12},

  // Choices
  group: {
    borderWidth: 0,
    padding: 0,
    margin: 0,
    minWidth: 0,
  },
  legend: {
    padding: 0,
    marginBlockEnd: 'var(--spacing-2)',
    color: 'var(--color-text-secondary)',
  },
  regions: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      [PHONE]: 'minmax(0, 1fr)',
    },
    gap: 'var(--spacing-2)',
  },
  choice: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized)',
      ':hover': 'inset 0 0 0 1px var(--color-text-secondary)',
    },
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':has(:focus-visible)': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  choiceOn: {
    backgroundColor: BRAND_SOFT,
    boxShadow: {
      default: \`inset 0 0 0 2px \${BRAND}\`,
      ':hover': \`inset 0 0 0 2px \${BRAND}\`,
    },
  },
  choiceOff: {cursor: 'not-allowed', opacity: 0.55},
  choiceInput: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    opacity: 0,
    cursor: 'inherit',
  },
  region: {minHeight: 60, paddingInline: 'var(--spacing-4)'},
  regionText: {flexGrow: 1, minWidth: 0},
  strong: {display: 'block', fontWeight: 600, lineHeight: '20px'},
  quiet: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  numeric: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  dial: {
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    boxSizing: 'border-box',
    flexShrink: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
  },
  dialOn: {borderWidth: 5, borderColor: BRAND},

  tintRow: {display: 'flex', gap: 'var(--spacing-2)'},
  tint: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    borderRadius: 'var(--radius-element)',
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':has(:focus-visible)': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  tintFill: (color: string) => ({backgroundColor: color}),
  tintCheck: {color: 'var(--color-background-card)', display: 'grid'},

  // Plans
  planBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-3)',
  },
  plans: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-2)',
  },
  plan: {
    alignItems: 'flex-start',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
  },
  planDial: {marginBlockStart: 2},
  planMain: {flexGrow: 1, minWidth: 0},
  planFeatures: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    rowGap: 4,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '18px',
  },
  planFeature: {display: 'inline-flex', alignItems: 'center', gap: 6},
  planTick: {color: BRAND, display: 'inline-flex'},
  planPrice: {textAlign: 'end', flexShrink: 0},
  planAmount: {
    display: 'block',
    fontSize: 20,
    lineHeight: '24px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
  },
  errorGap: {marginBlockStart: 'var(--spacing-3)'},

  // Rows (add-ons, invites, review)
  rows: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 60,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rowMain: {flexGrow: 1, minWidth: 0},
  ellipsis: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  subhead: {
    marginBlockStart: 'var(--spacing-6)',
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
  },
  composer: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-5)',
  },
  composerField: {flexGrow: 1, minWidth: 0},
  roleField: {width: 116, flexShrink: 0},
  reviewLabel: {
    width: {default: 112, [PHONE]: 84},
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
  },
  reviewRow: {paddingBlock: 'var(--spacing-3)'},

  // Preview
  preview: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 'var(--spacing-4)',
    minHeight: '100%',
    boxSizing: 'border-box',
    padding: 'var(--spacing-6)',
    backgroundColor: 'var(--color-background-muted)',
  },
  window: {
    overflow: 'hidden',
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'var(--shadow-med)',
  },
  windowBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    height: 40,
    paddingInline: 'var(--spacing-3)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  lights: {display: 'flex', gap: 5},
  light: {
    width: 8,
    height: 8,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  address: {
    flexGrow: 1,
    minWidth: 0,
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: 12,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
  },
  addressSlug: {color: 'var(--color-text-primary)', fontWeight: 600},
  windowHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 'var(--radius-element)',
    color: 'var(--color-background-card)',
    fontSize: 18,
    fontWeight: 700,
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  },
  tileLarge: {width: 64, height: 64, fontSize: 28},
  windowNav: {
    display: 'flex',
    gap: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-3)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  windowNavItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  windowNavOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  people: {
    listStyle: 'none',
    margin: 0,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-2)',
  },
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 36,
    fontSize: 13,
  },
  personRole: {marginInlineStart: 'auto', color: 'var(--color-text-secondary)'},
  bill: {
    margin: 0,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-3)',
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-card)',
    fontVariantNumeric: 'tabular-nums',
  },
  billLine: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    minHeight: 28,
    lineHeight: '28px',
  },
  billDetail: {fontSize: 13, color: 'var(--color-text-secondary)'},
  billAmount: {marginInlineStart: 'auto'},
  billTotal: {
    marginBlockStart: 'var(--spacing-2)',
    paddingBlockStart: 'var(--spacing-2)',
    borderTopWidth: 1,
    borderTopStyle: 'dashed',
    borderTopColor: 'var(--color-border-emphasized)',
    fontWeight: 600,
  },

  // Done
  done: {
    display: 'grid',
    placeItems: 'center',
    height: '100%',
    padding: 'var(--spacing-4)',
    boxSizing: 'border-box',
  },
  doneActions: {display: 'flex', gap: 'var(--spacing-2)'},
});

// ============= PIECES =============

function TerraceMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      aria-hidden="true"
      {...stylex.props(styles.mark)}>
      <path d="M2 21V15h6V9h6V3h8v18H2Z" fill="currentColor" opacity="0.28" />
      <path d="M2 21v-6h6v6H2Zm6 0V15h6v6H8Zm6 0V15h8v6h-8Z" fill="currentColor" />
    </svg>
  );
}

/** Radio-backed choice surface: native keyboard behaviour, custom look. */
function Choice({
  name,
  value,
  isSelected,
  isDisabled = false,
  onSelect,
  xstyle,
  children,
}: {
  name: string;
  value: string;
  isSelected: boolean;
  isDisabled?: boolean;
  onSelect: () => void;
  xstyle: stylex.StyleXStyles;
  children: ReactNode;
}) {
  return (
    <label
      {...stylex.props(
        styles.choice,
        xstyle,
        isSelected && styles.choiceOn,
        isDisabled && styles.choiceOff,
      )}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={isSelected}
        disabled={isDisabled}
        onChange={onSelect}
        {...stylex.props(styles.choiceInput)}
      />
      {children}
    </label>
  );
}

function Dial({isOn, xstyle}: {isOn: boolean; xstyle?: stylex.StyleXStyles}) {
  return (
    <span
      aria-hidden="true"
      {...stylex.props(styles.dial, isOn && styles.dialOn, xstyle)}
    />
  );
}

function ProgressRail({
  current,
  furthest,
  answersFor,
  onGo,
}: {
  current: number;
  furthest: number;
  answersFor: (id: StepId) => string;
  onGo: (index: number) => void;
}) {
  return (
    <nav aria-label="Setup steps">
      <ol {...stylex.props(styles.railSteps)}>
        {STEPS.map((step, index) => {
          const isDone = index < furthest && index !== current;
          const isNow = index === current;
          const canGo = index <= furthest && !isNow;
          const body = (
            <>
              <span
                aria-hidden="true"
                {...stylex.props(
                  styles.railNode,
                  isDone && styles.railNodeDone,
                  isNow && styles.railNodeNow,
                )}>
                {isDone ? (
                  <Icon icon={CheckIcon} size="xsm" color="inherit" />
                ) : (
                  index + 1
                )}
              </span>
              <span {...stylex.props(styles.railText)}>
                <span
                  {...stylex.props(
                    styles.railLabel,
                    !isDone && !isNow && styles.railLabelIdle,
                  )}>
                  {step.label}
                </span>
                <span {...stylex.props(styles.railAnswer)}>
                  {index <= furthest ? answersFor(step.id) : ''}
                </span>
              </span>
            </>
          );
          return (
            <li key={step.id} {...stylex.props(styles.railStep)}>
              {index < STEPS.length - 1 && (
                <span aria-hidden="true" {...stylex.props(styles.railLine)}>
                  <span
                    {...stylex.props(
                      styles.railFill,
                      index < furthest && styles.railFillOn,
                    )}
                  />
                </span>
              )}
              {canGo ? (
                <button
                  type="button"
                  onClick={() => onGo(index)}
                  {...stylex.props(styles.railButton, styles.railButtonLive)}>
                  {body}
                </button>
              ) : (
                <div
                  aria-current={isNow ? 'step' : undefined}
                  {...stylex.props(styles.railButton)}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function WorkspacePreview({answers}: {answers: Answers}) {
  const bill = billFor(answers);
  const tint = TINTS.find(item => item.id === answers.tint) ?? TINTS[0];
  const people = [
    {name: OWNER.name, role: 'Owner'},
    ...answers.invites.map(invite => ({
      name: nameFromEmail(invite.email),
      role: ROLES.find(role => role.value === invite.role)?.label ?? '',
    })),
  ];
  const shown = people.length > 5 ? people.slice(0, 4) : people;
  return (
    <div {...stylex.props(styles.preview)}>
      <div {...stylex.props(styles.window)}>
        <div {...stylex.props(styles.windowBar)}>
          <span aria-hidden="true" {...stylex.props(styles.lights)}>
            <span {...stylex.props(styles.light)} />
            <span {...stylex.props(styles.light)} />
            <span {...stylex.props(styles.light)} />
          </span>
          <span {...stylex.props(styles.address, styles.ellipsis)}>
            terrace.app/
            <span {...stylex.props(styles.addressSlug)}>
              {answers.slug || 'your-team'}
            </span>
          </span>
        </div>
        <div {...stylex.props(styles.windowHead)}>
          <span
            aria-hidden="true"
            {...stylex.props(styles.tile, styles.tintFill(tint.color))}>
            {(answers.name.trim()[0] ?? 'T').toUpperCase()}
          </span>
          <span {...stylex.props(styles.rowMain)}>
            <span {...stylex.props(styles.strong, styles.ellipsis)}>
              {answers.name.trim() || 'Your workspace'}
            </span>
            <span {...stylex.props(styles.quiet)}>
              {plural(people.length, 'person', 'people')}
            </span>
          </span>
        </div>
        <div aria-hidden="true" {...stylex.props(styles.windowNav)}>
          <span {...stylex.props(styles.windowNavItem)}>
            <Icon icon={InboxIcon} size="xsm" color="inherit" />
            Inbox
          </span>
          <span {...stylex.props(styles.windowNavItem)}>
            <Icon icon={FolderIcon} size="xsm" color="inherit" />
            Projects
          </span>
          <span {...stylex.props(styles.windowNavItem, styles.windowNavOn)}>
            <Icon icon={UsersIcon} size="xsm" color="inherit" />
            People
          </span>
        </div>
        <ul {...stylex.props(styles.people)}>
          {shown.map((person, index) => (
            <li key={\`\${person.name}-\${index}\`} {...stylex.props(styles.person)}>
              <Avatar name={person.name} size={24} />
              <span {...stylex.props(styles.ellipsis)}>{person.name}</span>
              <span {...stylex.props(styles.personRole)}>{person.role}</span>
            </li>
          ))}
          {people.length > shown.length && (
            <li {...stylex.props(styles.person, styles.quiet)}>
              and {people.length - shown.length} more
            </li>
          )}
        </ul>
      </div>
      <div {...stylex.props(styles.bill)}>
        {bill.lines.map(line => (
          <div key={line.label} {...stylex.props(styles.billLine)}>
            <span>{line.label}</span>
            <span {...stylex.props(styles.billDetail)}>{line.detail}</span>
            <span {...stylex.props(styles.billAmount)}>\${line.amount}</span>
          </div>
        ))}
        <div {...stylex.props(styles.billLine, styles.billTotal)}>
          <span>Per month</span>
          {answers.billing === 'yearly' && bill.total > 0 && (
            <span {...stylex.props(styles.billDetail)}>billed yearly</span>
          )}
          <span {...stylex.props(styles.billAmount)}>\${bill.total}</span>
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function FormWizardTemplate() {
  const [answers, setAnswers] = useState(RESUMED);
  const [step, setStep] = useState(2);
  const [furthest, setFurthest] = useState(2);
  const [isFromReview, setIsFromReview] = useState(false);
  const [hasTried, setHasTried] = useState(false);
  const [phase, setPhase] = useState<'editing' | 'creating' | 'done'>('editing');
  const [isSlugEdited, setIsSlugEdited] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);
  const groupId = useId();

  const hasRail = useMediaQuery('(min-width: 900px)');
  const hasPreview = useMediaQuery('(min-width: 1200px)');

  const current = STEPS[step];
  const errors = useMemo(
    () => stepErrors(current.id, answers),
    [current.id, answers],
  );
  const shownErrors = hasTried ? errors : {};
  const bill = billFor(answers);
  const tint = TINTS.find(item => item.id === answers.tint) ?? TINTS[0];
  const region =
    REGIONS.find(item => item.id === answers.region) ?? REGIONS[0];

  const patch = (next: Partial<Answers>) =>
    setAnswers(previous => ({...previous, ...next}));

  // Move focus to the new step's title so keyboard and screen reader users
  // land at the top of what changed. Skipped on first paint.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (phase !== 'creating') return undefined;
    const timer = setTimeout(() => setPhase('done'), 1200);
    return () => clearTimeout(timer);
  }, [phase]);

  const goTo = (index: number) => {
    setIsFromReview(current.id === 'review' && index < step);
    setHasTried(false);
    setStep(index);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (phase !== 'editing') return;
    if (Object.keys(errors).length > 0) {
      setHasTried(true);
      return;
    }
    if (current.id === 'review') {
      setPhase('creating');
      return;
    }
    const next = isFromReview ? STEPS.length - 1 : step + 1;
    setHasTried(false);
    setIsFromReview(false);
    setFurthest(Math.max(furthest, next));
    setStep(next);
  };

  const addInvite = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      setInviteError('Enter a full address, like name@company.com.');
      return;
    }
    if (
      email === OWNER.email ||
      answers.invites.some(invite => invite.email === email)
    ) {
      setInviteError(\`\${email} is already on the list.\`);
      return;
    }
    patch({invites: [...answers.invites, {email, role: inviteRole}]});
    setInviteEmail('');
    setInviteError(null);
  };

  const restart = () => {
    setAnswers(BLANK);
    setIsSlugEdited(false);
    setStep(0);
    setFurthest(0);
    setHasTried(false);
    setPhase('editing');
  };

  const answersFor = (id: StepId): string => {
    if (id === 'workspace') return answers.name.trim() || 'Not named yet';
    if (id === 'team') {
      return answers.invites.length === 0
        ? 'Just you'
        : plural(answers.invites.length, 'invite', 'invites');
    }
    if (id === 'plan') return \`\${bill.plan.label}, \${answers.billing}\`;
    return 'Ready to create';
  };

  // ---- steps ----

  const workspaceStep = (
    <FormLayout>
      <TextInput
        label="Workspace name"
        size="lg"
        placeholder="Northwind Robotics"
        value={answers.name}
        onChange={name =>
          patch(isSlugEdited ? {name} : {name, slug: slugify(name)})
        }
        status={
          shownErrors.name
            ? {type: 'error', message: shownErrors.name}
            : undefined
        }
      />
      <InputGroup
        label="Web address"
        size="lg"
        status={
          shownErrors.slug
            ? {type: 'error', message: shownErrors.slug}
            : undefined
        }>
        <InputGroupText>terrace.app/</InputGroupText>
        <TextInput
          label="Web address"
          isLabelHidden
          value={answers.slug}
          onChange={slug => {
            setIsSlugEdited(true);
            patch({slug});
          }}
        />
      </InputGroup>
      <fieldset {...stylex.props(styles.group)}>
        <legend {...stylex.props(styles.legend)}>Icon color</legend>
        <div {...stylex.props(styles.tintRow)}>
          {TINTS.map(tint => (
            <label
              key={tint.id}
              title={tint.label}
              {...stylex.props(styles.tint, styles.tintFill(tint.color))}>
              <input
                type="radio"
                name={\`\${groupId}-tint\`}
                aria-label={tint.label}
                checked={answers.tint === tint.id}
                onChange={() => patch({tint: tint.id})}
                {...stylex.props(styles.choiceInput)}
              />
              {answers.tint === tint.id && (
                <span aria-hidden="true" {...stylex.props(styles.tintCheck)}>
                  <Icon icon={CheckIcon} size="sm" color="inherit" />
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset {...stylex.props(styles.group)}>
        <legend {...stylex.props(styles.legend)}>Data region</legend>
        <div {...stylex.props(styles.regions)}>
          {REGIONS.map(item => (
            <Choice
              key={item.id}
              name={\`\${groupId}-region\`}
              value={item.id}
              isSelected={answers.region === item.id}
              onSelect={() => patch({region: item.id})}
              xstyle={styles.region}>
              <Dial isOn={answers.region === item.id} />
              <span {...stylex.props(styles.regionText)}>
                <span {...stylex.props(styles.strong)}>{item.label}</span>
                <span {...stylex.props(styles.quiet)}>{item.place}</span>
              </span>
              <span {...stylex.props(styles.quiet, styles.numeric)}>
                {item.latency} ms
              </span>
            </Choice>
          ))}
        </div>
      </fieldset>
    </FormLayout>
  );

  const teamStep = (
    <div>
      <div {...stylex.props(styles.composer)}>
        <div {...stylex.props(styles.composerField)}>
          <TextInput
            label="Email address"
            isLabelHidden
            size="lg"
            type="email"
            placeholder="name@company.com"
            value={inviteEmail}
            onChange={value => {
              setInviteEmail(value);
              setInviteError(null);
            }}
            onKeyDown={event => {
              // Enter adds a person while there is text; empty Enter submits.
              if (event.key === 'Enter' && inviteEmail.trim() !== '') {
                event.preventDefault();
                addInvite();
              }
            }}
            status={
              inviteError ? {type: 'error', message: inviteError} : undefined
            }
          />
        </div>
        <div {...stylex.props(styles.roleField)}>
          <Selector
            label="Role for new invite"
            isLabelHidden
            size="lg"
            options={ROLES}
            value={inviteRole}
            onChange={setInviteRole}
          />
        </div>
        <Button label="Add" size="lg" onClick={addInvite} />
      </div>
      <div {...stylex.props(styles.rows)}>
        <div {...stylex.props(styles.row)}>
          <Avatar name={OWNER.name} size={32} />
          <span {...stylex.props(styles.rowMain)}>
            <span {...stylex.props(styles.strong)}>{OWNER.name}</span>
            <span {...stylex.props(styles.quiet, styles.ellipsis)}>
              {OWNER.email}
            </span>
          </span>
          <Text color="secondary">Owner</Text>
        </div>
        {answers.invites.map(invite => (
          <div key={invite.email} {...stylex.props(styles.row)}>
            <Avatar name={nameFromEmail(invite.email)} size={32} />
            <span {...stylex.props(styles.rowMain)}>
              <span {...stylex.props(styles.strong, styles.ellipsis)}>
                {nameFromEmail(invite.email)}
              </span>
              <span {...stylex.props(styles.quiet, styles.ellipsis)}>
                {invite.email}
              </span>
            </span>
            <div {...stylex.props(styles.roleField)}>
              <Selector
                label={\`Role for \${invite.email}\`}
                isLabelHidden
                options={ROLES}
                value={invite.role}
                onChange={role =>
                  patch({
                    invites: answers.invites.map(item =>
                      item.email === invite.email ? {...item, role} : item,
                    ),
                  })
                }
              />
            </div>
            <IconButton
              label={\`Remove \${invite.email}\`}
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() =>
                patch({
                  invites: answers.invites.filter(
                    item => item.email !== invite.email,
                  ),
                })
              }
            />
          </div>
        ))}
      </div>
    </div>
  );

  const planStep = (
    <div>
      <div {...stylex.props(styles.planBar)}>
        <Text color="secondary">
          Priced for {plural(bill.seats, 'person', 'people')}
        </Text>
        <SegmentedControl
          label="Billing period"
          value={answers.billing}
          onChange={value => patch({billing: value as Billing})}>
          <SegmentedControlItem value="monthly" label="Monthly" />
          <SegmentedControlItem value="yearly" label="Yearly, save 20%" />
        </SegmentedControl>
      </div>
      <fieldset {...stylex.props(styles.group)}>
        <VisuallyHidden as="legend">Plan</VisuallyHidden>
        <div {...stylex.props(styles.plans)}>
          {PLANS.map(plan => {
            const isSelected = answers.plan === plan.id;
            const isTooSmall =
              plan.seatCap !== undefined && bill.seats > plan.seatCap;
            const price = plan.price[answers.billing];
            return (
              <Choice
                key={plan.id}
                name={\`\${groupId}-plan\`}
                value={plan.id}
                isSelected={isSelected}
                isDisabled={isTooSmall && !isSelected}
                onSelect={() => patch({plan: plan.id})}
                xstyle={styles.plan}>
                <Dial isOn={isSelected} xstyle={styles.planDial} />
                <span {...stylex.props(styles.planMain)}>
                  <span {...stylex.props(styles.strong)}>{plan.label}</span>
                  <span {...stylex.props(styles.quiet)}>{plan.summary}</span>
                  <span {...stylex.props(styles.planFeatures)}>
                    {plan.features.map(feature => (
                      <span
                        key={feature}
                        {...stylex.props(styles.planFeature)}>
                        <span
                          aria-hidden="true"
                          {...stylex.props(styles.planTick)}>
                          <Icon icon={CheckIcon} size="xsm" color="inherit" />
                        </span>
                        {feature}
                      </span>
                    ))}
                  </span>
                </span>
                <span {...stylex.props(styles.planPrice)}>
                  <span {...stylex.props(styles.planAmount)}>\${price}</span>
                  <span {...stylex.props(styles.quiet)}>
                    {price === 0 ? 'free' : 'per seat'}
                  </span>
                </span>
              </Choice>
            );
          })}
        </div>
      </fieldset>
      {shownErrors.plan && (
        <div {...stylex.props(styles.errorGap)}>
          <FieldStatus
            type="error"
            variant="detached"
            message={shownErrors.plan}
          />
        </div>
      )}
      <Heading level={2} xstyle={styles.subhead}>
        Add-ons
      </Heading>
      <div {...stylex.props(styles.rows)}>
        {ADDONS.map(addon => {
          const isIncluded = addon.includedIn === answers.plan;
          return (
            <div key={addon.id} {...stylex.props(styles.row)}>
              <div {...stylex.props(styles.rowMain)}>
                <CheckboxInput
                  label={addon.label}
                  description={addon.detail}
                  value={isIncluded || answers.addons.includes(addon.id)}
                  isReadOnly={isIncluded}
                  onChange={checked =>
                    patch({
                      addons: checked
                        ? [...answers.addons, addon.id]
                        : answers.addons.filter(id => id !== addon.id),
                    })
                  }
                />
              </div>
              {isIncluded ? (
                <Badge label="Included" variant="success" />
              ) : (
                <span {...stylex.props(styles.quiet, styles.numeric)}>
                  \${addon.perSeat} per seat
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const reviewRows: Array<{step: number; label: string; value: ReactNode}> = [
    {
      step: 0,
      label: 'Workspace',
      value: (
        <>
          <span {...stylex.props(styles.strong)}>{answers.name}</span>
          <span {...stylex.props(styles.quiet)}>
            terrace.app/{answers.slug}, stored in {region.place}
          </span>
        </>
      ),
    },
    {
      step: 1,
      label: 'Team',
      value: (
        <>
          <span {...stylex.props(styles.strong)}>
            {plural(bill.seats, 'person', 'people')}
          </span>
          <span {...stylex.props(styles.quiet)}>
            {answers.invites.length === 0
              ? 'Just you for now'
              : answers.invites
                  .map(invite => nameFromEmail(invite.email))
                  .join(', ')}
          </span>
        </>
      ),
    },
    {
      step: 2,
      label: 'Plan',
      value: (
        <>
          <span {...stylex.props(styles.strong)}>
            {bill.plan.label}, billed {answers.billing}
          </span>
          <span {...stylex.props(styles.quiet)}>
            {bill.lines.length === 1
              ? 'No add-ons'
              : \`With \${bill.lines
                  .slice(1)
                  .map(line => line.label.toLowerCase())
                  .join(' and ')}\`}
          </span>
        </>
      ),
    },
  ];

  const reviewStep = (
    <div {...stylex.props(styles.rows)}>
      {reviewRows.map(row => (
        <div key={row.label} {...stylex.props(styles.row, styles.reviewRow)}>
          <span {...stylex.props(styles.reviewLabel)}>{row.label}</span>
          <span {...stylex.props(styles.rowMain)}>{row.value}</span>
          <Button
            label={\`Edit \${row.label.toLowerCase()}\`}
            variant="ghost"
            onClick={() => goTo(row.step)}>
            Edit
          </Button>
        </div>
      ))}
      <div {...stylex.props(styles.row, styles.reviewRow)}>
        <span {...stylex.props(styles.reviewLabel)}>Total</span>
        <span {...stylex.props(styles.rowMain, styles.numeric)}>
          <span {...stylex.props(styles.strong)}>\${bill.total} per month</span>
          <span {...stylex.props(styles.quiet)}>
            {bill.total === 0
              ? 'No card needed'
              : answers.billing === 'yearly'
                ? \`$\${(bill.total * 12).toLocaleString('en-US')} charged today\`
                : 'First charge today'}
          </span>
        </span>
      </div>
    </div>
  );

  const stepBody: Record<StepId, ReactNode> = {
    workspace: workspaceStep,
    team: teamStep,
    plan: planStep,
    review: reviewStep,
  };

  const brand = (
    <div {...stylex.props(styles.brandRow)}>
      <TerraceMark />
      Terrace
    </div>
  );

  return (
    <div style={BRAND_TOKENS} {...stylex.props(styles.root)}>
      <Layout
        height="fill"
        header={
          hasRail ? undefined : (
            <LayoutHeader hasDivider padding={0}>
              <div {...stylex.props(styles.header)}>
                {brand}
                {phase !== 'done' && (
                  <Text color="secondary" hasTabularNumbers>
                    Step {step + 1} of {STEPS.length}
                  </Text>
                )}
              </div>
              <div aria-hidden="true" {...stylex.props(styles.segments)}>
                {STEPS.map((item, index) => (
                  <span
                    key={item.id}
                    {...stylex.props(
                      styles.segment,
                      (index <= step || phase === 'done') && styles.segmentOn,
                    )}
                  />
                ))}
              </div>
            </LayoutHeader>
          )
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider padding={0} width={288}>
              <div {...stylex.props(styles.rail)}>
                {brand}
                <ProgressRail
                  current={phase === 'done' ? STEPS.length : step}
                  furthest={phase === 'done' ? STEPS.length : furthest}
                  answersFor={answersFor}
                  onGo={index => phase === 'editing' && goTo(index)}
                />
                <div {...stylex.props(styles.railFoot)}>
                  <Button label="Start over" variant="ghost" onClick={restart} />
                </div>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            {phase === 'done' ? (
              <div {...stylex.props(styles.done)}>
                <EmptyState
                  headingLevel={1}
                  icon={
                    <span
                      {...stylex.props(
                        styles.tile,
                        styles.tileLarge,
                        styles.tintFill(tint.color),
                      )}>
                      {answers.name.trim()[0]?.toUpperCase()}
                    </span>
                  }
                  title={\`\${answers.name} is ready\`}
                  description={
                    answers.invites.length === 0
                      ? \`Find it at terrace.app/\${answers.slug}.\`
                      : \`\${plural(answers.invites.length, 'invite is', 'invites are')} on the way. Find it at terrace.app/\${answers.slug}.\`
                  }
                  actions={
                    <div {...stylex.props(styles.doneActions)}>
                      <Button
                        label="Set up another"
                        variant="primary"
                        onClick={restart}
                      />
                    </div>
                  }
                />
              </div>
            ) : (
              <form
                noValidate
                onSubmit={submit}
                {...stylex.props(styles.form)}>
                <div key={current.id} {...stylex.props(styles.scroller)}>
                  <div {...stylex.props(styles.column)}>
                    <div {...stylex.props(styles.stepHead)}>
                      <Heading
                        ref={titleRef}
                        level={1}
                        tabIndex={-1}
                        xstyle={styles.stepTitle}>
                        {current.title}
                      </Heading>
                      <Text color="secondary">{current.hint}</Text>
                    </div>
                    {stepBody[current.id]}
                  </div>
                </div>
                <div {...stylex.props(styles.actions)}>
                  <div {...stylex.props(styles.actionsInner)}>
                    {step > 0 && (
                      <span {...stylex.props(styles.actionsBack)}>
                        <Button
                          label="Back"
                          variant="ghost"
                          size="lg"
                          isDisabled={phase === 'creating'}
                          icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                          onClick={() => goTo(step - 1)}
                        />
                      </span>
                    )}
                    {!hasPreview && step >= 2 && (
                      <span {...stylex.props(styles.actionsTotal)}>
                        \${bill.total}/mo
                      </span>
                    )}
                    <span
                      {...stylex.props(
                        (hasPreview || step < 2) && styles.actionsPush,
                      )}>
                      <Button
                        type="submit"
                        label={
                          current.id === 'review'
                            ? 'Create workspace'
                            : isFromReview
                              ? 'Back to review'
                              : 'Continue'
                        }
                        variant="primary"
                        size="lg"
                        isLoading={phase === 'creating'}
                        endContent={
                          current.id === 'review' ? undefined : (
                            <Icon
                              icon={ArrowRightIcon}
                              size="sm"
                              color="inherit"
                            />
                          )
                        }
                      />
                    </span>
                  </div>
                </div>
              </form>
            )}
          </LayoutContent>
        }
        end={
          hasPreview ? (
            <LayoutPanel
              hasDivider
              padding={0}
              width={400}
              role="complementary"
              label="Workspace preview">
              <WorkspacePreview answers={answers} />
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};