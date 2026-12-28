import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Customer Health Renewals',
  description:
    'Six months of renewals as stacked bricks: each brick is one customer, as tall as the contract is big and as red as the customer is unhappy, with a dashed line for what is likely to stay. A total runs against the goal, and the list below gives each customer a ring of four signals and one plain reason. The side panel shows the signals with their trend and one thing to do next; starting it lifts the signal, and the ring, brick, line and total follow, with undo. Filter by month, mood or name. Choose over kpi-dashboard when the numbers are customers someone has to call.',
  category: 'SaaS - Customer Health Renewals',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
