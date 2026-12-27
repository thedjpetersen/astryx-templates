import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Operations Dashboard',
  description:
    'Review desk for time-bound decisions: a sentence that states what is overdue, deadline filters, and a runway that plots every open review by due time across five lanes with the overdue zone, live clock, and shift handoff marked. A dense queue shows checks, owner, and a counting SLA ring per review, and a docked decision panel gates Approve on its checks, extends deadlines, reassigns, unblocks, and sends back with undo. New reviews join the runway from a validated form. Choose it when work has owners and deadlines; choose kpi-dashboard when the page reports metrics.',
  category: 'Operations',
  componentsUsed: [
    'Avatar',
    'Banner',
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'LayerProvider',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
