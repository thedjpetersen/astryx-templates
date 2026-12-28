import {
  BriefcaseBusinessIcon,
  ChartNoAxesColumnIcon,
  Gamepad2Icon,
  LayoutTemplateIcon,
  MegaphoneIcon,
  SmartphoneIcon,
  SparklesIcon,
  StoreIcon,
  type LucideIcon,
} from 'lucide-react';

import {templates, templatesById} from './templateRegistry';
import type {TemplateEntry} from './templateRegistry';

export interface Collection {
  slug: string;
  /** Short label for filter pills. */
  label: string;
  title: string;
  description: string;
  icon: LucideIcon;
  entries: TemplateEntry[];
}

interface CollectionSpec extends Omit<Collection, 'entries'> {
  /** Hand-picked templates, best first. */
  ids: string[];
  /** Whole families that belong here, after the picks. */
  categories?: string[];
}

const SPECS: CollectionSpec[] = [
  {
    slug: 'smb-sites',
    label: 'SMB Websites',
    title: 'Small business websites',
    description:
      'Squarespace-style sites for Main Street: restaurants, plant shops, salons, groomers, contractors, studios, clinics and omnichannel booking.',
    icon: LayoutTemplateIcon,
    ids: [
      'smb-plant-flower-shop',
      'smb-omnichannel-business-hub',
      'smb-restaurant-bistro',
      'smb-food-truck-catering',
      'smb-pet-grooming-salon',
      'smb-home-renovation-contractor',
      'smb-cafe-bakery-preorder',
      'smb-photographer-portfolio',
      'smb-interior-design-studio',
      'smb-real-estate-agent',
      'smb-plumbing-hvac-trades',
      'smb-spa-massage-studio',
    ],
    categories: ['Small Business Sites'],
  },
  {
    slug: 'ecommerce',
    label: 'Ecommerce',
    title: 'Ecommerce & storefronts',
    description:
      'The whole order: storefront, product page, checkout, tracking, returns, billing and dunning.',
    icon: StoreIcon,
    ids: [
      'storefront-browse',
      'product-detail-gallery',
      'cart-checkout-flow',
      'order-tracking',
      'returns-exchange-flow',
      'hosted-checkout-flow',
      'storefront-admin-home',
      'ecommerce-return-triage',
      'retail-planogram-audit',
      'subscription-billing-portal',
      'subscription-dunning-workbench',
      'order-history-page',
      'product-quickview-showcase',
      'product-features-reviews',
      'storefront-promo-navigation',
      'product-list',
      'pricing-plans',
      'mobile-store-aisle-finder',
      'mobile-resale-listing-composer',
      'mobile-price-drop-watchlist',
      'mobile-size-fit-profile',
      'mobile-biometric-checkout',
      'mobile-subscription-audit',
      'warehouse-slotting-optimizer',
      'live-auction-room',
      'marketplace-duo-landing',
      'product-comparison-landing',
      'subscription-paywall-sheet',
      'referral-rewards-card',
      'email-campaign-builder',
    ],
  },
  {
    slug: 'small-business',
    label: 'Small Business',
    title: 'Small business & operations',
    description:
      'Get paid, pay people and run the day: invoices, payroll, bookings, tips, kitchen tickets, shifts and field crews.',
    icon: BriefcaseBusinessIcon,
    ids: [
      'invoice-builder',
      'booking-availability-picker',
      'fin-payroll-run',
      'kds-expo-line',
      'expense-approval-queue',
      'fin-invoices-billpay',
      'fin-contractor-payments',
      'crm-contact-record',
      'esignature-envelope-flow',
      'tipping-terminal-screen',
      'restaurant-shift-swap-console',
      'hotel-housekeeping-turnover',
      'field-service-dispatch-radar',
      'mobile-invoice-chaser',
      'mobile-receipt-inbox',
      'mobile-tip-pool-split',
      'mobile-hours-mileage-log',
      'mobile-shift-claim-board',
      'mobile-route-manifest',
      'mobile-site-photo-checklist',
      'mobile-tutor-session-notes',
      'storefront-admin-home',
      'fleet-dispatch-board',
      'team-scheduler',
      'time-off-planner',
      'transactions-ledger',
      'budget-tracker',
      'payout-statements',
      'fin-corporate-cards',
      'fin-tax-filings',
      'fin-paystub-detail',
      'hr-onboarding-flow',
      'hr-time-attendance',
      'it-inventory-orders',
      'shared-team-inbox',
      'support-chat-copilot',
      'email-campaign-builder',
      'construction-rfi-tracker',
    ],
  },
  {
    slug: 'dashboards',
    label: 'Dashboards',
    title: 'Dashboards & analytics',
    description:
      'Executive summaries, KPI walls, funnels, cohorts and logs, each built around the question it answers.',
    icon: ChartNoAxesColumnIcon,
    ids: [
      'dashboard-executive-summary',
      'dashboard-split',
      'dashboard-tabbed',
      'activation-funnel-analytics',
      'logs-explorer',
      'kpi-dashboard',
    ],
    categories: ['Dashboard', 'Monitoring'],
  },
  {
    slug: 'ai-agents',
    label: 'AI & Agents',
    title: 'AI & agent workspaces',
    description:
      'Chat with artifacts, tool streams, mission control, sub-agent monitors, context inspectors and glasses HUDs.',
    icon: SparklesIcon,
    ids: [
      'ai-chat-artifact',
      'mission-control-kanban',
      'sub-agent-monitor',
      'ai-chat-tool-stream',
      'compaction-inspector',
      'glasses-voice-chat',
      'glasses-triage-hud',
      'glasses-ambient-home',
    ],
    categories: ['AI Chat', 'AI'],
  },
  {
    slug: 'mobile',
    label: 'Mobile',
    title: 'Mobile-first apps',
    description:
      'One-hand phone apps with bottom sheets, thumb docks and real gestures. They stay phone-shaped on a desktop.',
    icon: SmartphoneIcon,
    ids: [
      'mobile-sleep-morning-report',
      'mobile-p2p-payment-flow',
      'mobile-transit-companion',
      'mobile-banking-home-insights',
    ],
    categories: ['Mobile'],
  },
  {
    slug: 'marketing',
    label: 'Marketing',
    title: 'Marketing sites',
    description: 'Landing pages, section galleries, press kits and launch pages.',
    icon: MegaphoneIcon,
    ids: ['saas-landing-page', 'hardware-product-landing', 'marketing-hero-showcase'],
    categories: ['Marketing'],
  },
  {
    slug: 'interactive',
    label: 'Interactive',
    title: 'Interactive flagships',
    description:
      'The deep ones. Play a groovebox, pick a seat, plan a crane lift, call an election or balance an aircraft.',
    icon: Gamepad2Icon,
    ids: [
      'step-sequencer-groovebox',
      'venue-seat-picker',
      'crane-lift-planner',
      'election-returns-desk',
      'live-auction-room',
      'lims-plate-workbench',
      'ttrpg-encounter-tracker',
      'ham-contest-logger',
      'air-cargo-uld-builder',
      'theme-token-studio',
      'multiplayer-whiteboard-replay',
      'podcast-word-splicer',
      'bezier-easing-studio',
      'video-editor-workspace',
      'workflow-studio-canvas',
      'schema-designer-erd',
      'warehouse-slotting-optimizer',
      'vertical-farm-rack-console',
    ],
    categories: ['Explorables', 'Interaction', 'Play'],
  },
];

const ANALYTICS_EXTRAS = [
  'operations-dashboard',
  'workforce-analytics',
  'feature-adoption-cohort',
  'agent-events-dashboard',
  'sessions-attention-dashboard',
  'pr-verification-dashboard',
  'cloud-cost-analyzer',
  'payments-platform-overview',
  'metric-brush-explorer',
  'model-evaluation-scoreboard',
  'customer-health-renewals',
  'portfolio-holdings',
  'treasury-cash-position',
  'data-quality-monitors',
  'ops-wall-display',
  'system-status-page',
  'milestone-burnup',
  'kpi-strip',
  'table-chart',
  'mobile-creator-pulse',
];

function resolve({ids, categories = [], ...rest}: CollectionSpec): Collection {
  const picked = new Set<TemplateEntry>();
  const pick = (id: string) => {
    const entry = templatesById.get(id);
    if (entry) picked.add(entry);
  };
  ids.forEach(pick);
  templates
    .filter(entry => categories.includes(entry.category))
    .forEach(entry => picked.add(entry));
  if (rest.slug === 'dashboards') ANALYTICS_EXTRAS.forEach(pick);
  return {...rest, entries: [...picked]};
}

export const collections: Collection[] = SPECS.map(resolve);

export function findCollection(slug: string | undefined): Collection | undefined {
  return slug === undefined ? undefined : collections.find(c => c.slug === slug);
}
