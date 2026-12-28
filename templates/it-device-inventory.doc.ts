import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Device Fleet Inventory',
  description:
    'Every company laptop and phone in one sortable, selectable table, 142 devices with owner, system, last seen, warranty end, and status. Two charts above the table are its filters: system versions per platform as clickable bars (newest, one behind, too old), and a warranty horizon that stacks one square per device into the quarter its cover ends, with the cost to replace what runs out this year. A floating bar locks or updates the picked devices, updates move the chart, and a row opens a drawer with the device’s facts. On phones the table keeps device, owner, and status. Choose over fleet-node-status when the fleet is employee laptops and phones with owners and warranties, not homogeneous servers; choose over it-device-detail when the job is finding and fixing many devices at once.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
