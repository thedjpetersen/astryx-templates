import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Bill Pay & Invoice Inbox',
  description:
    'Vendor bill review in three panes: bills by stage under a cash-out-by-week chart, the invoice itself drawn as paper with a box over every scanned value, and the same values as fields. Fields and boxes light each other up, shaky values must be confirmed, every line needs an account, and the approval route and pay date follow from the total. Sending is held until nothing is missing. Choose over expense-approval-queue when the money is vendor invoices with scanning, coding and payment dates; choose over fin-contractor-payments when payees are companies, not people with tax forms.',
  category: 'Workforce Finance',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
