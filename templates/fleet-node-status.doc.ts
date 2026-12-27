import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fleet Node Status',
  description:
    'Availability console for 400 agent nodes. A density map draws one square per node (split = degraded, hollow = offline, hatched = draining), grouped by region, platform, or owner and colored by status, CPU, or agent version, with a hover card, arrow-key navigation, and a docked inspector (24-hour heartbeat strip, usage sparklines, Restart / Drain / Upgrade that update the live counts). A SegmentedControl switches to a sortable 36px table or a per-owner health rollup. Clickable status counters and version bars filter by dimming, so nodes keep their place. Choose over dashboard-filterable or operations-dashboard when the unit is a homogeneous fleet best shown as a density grid with drill-down, not KPI widgets.',
  category: 'Dashboard - Fleet Health',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Pagination',
    'SegmentedControl',
    'Selector',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
