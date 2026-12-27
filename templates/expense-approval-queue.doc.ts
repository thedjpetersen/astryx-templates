import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Expense Approvals',
  description:
    'Card-expense approvals for a manager: a queue split into Needs a look and Within policy, a detail pane with policy checks worked out from the expense (cost per person or night against a limit gauge, alcohol lines, duplicates, missing receipts, receipt and charge mismatch), and a hand-drawn SVG receipt with the offending line highlighted. Approve and Flag act at once, move to the next expense, and can be undone from the decision bar; J, K, A, F, and Z drive it from the keyboard. Expenses within policy can be approved from the row or all together, and flagging writes an editable message to the employee. Choose over shared-team-inbox when the queue holds spending that needs a verdict; choose over table-index-detail when approve or flag with evidence is the point.',
  category: 'Finance - Expense Approvals',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
