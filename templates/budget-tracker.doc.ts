import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Budget Tracker',
  description:
    "A household's month at a glance: how much is left and how much that is per day, a running-total chart against an even pace, and a budget list whose rows share one scale, so Today and Budget are two straight lines through every bar. Fills past Today turn amber, fills past Budget turn red. An over-budget row opens inline to its purchases and a move-money editor (source, amount slider) that previews both rows before the move is made. A docked month panel splits income into bills, budgets, and savings, ticks off bills, and lists moves with undo. Add expense updates everything. Choose over kpi-dashboard or dashboard-executive-summary when the story is personal budgets, pace, and moving money between them.",
  category: 'Finance - Budget Tracker',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'NumberInput',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
