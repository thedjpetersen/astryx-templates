import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Transactions Ledger',
  description:
    'Business bank account for one month. Daily cash flow bars filter the ledger to a day; rows carry the running balance, a category picked in place, a memo edited in place, and a checkbox that matches the row to the bank statement. A footer keeps the matched total against the statement and the difference left, and the month can be closed once everything is matched and sorted. Choosing a name opens a drawer with the receipt, balance after, and the same edits for phones. Deterministic, cents-accurate fixtures.',
  category: 'Finance - Transactions Ledger',
  componentsUsed: [
    'Layout',
    'LayoutHeader',
    'LayoutContent',
    'LayoutFooter',
    'Button',
    'CheckboxInput',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
