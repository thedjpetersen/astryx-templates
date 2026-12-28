import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Global Contractor Payments',
  description:
    'Contractor payout queue: invoices grouped into needs approval, on hold and in the batch, each opening to its line items, billed hours against the contract, and pay details. Approving an invoice moves the row into the batch and adds it to a running receipt in the end panel, split by country with exchange rates and what is left in the bank. A missing or expired W-9 or W-8BEN holds an invoice until the form arrives, and a tax forms view tracks yearly pay against the 1099 threshold. Choose over fin-payroll-run when paying contractors on invoices rather than employees on a pay cycle; choose over fin-invoices-billpay when the payees are people with tax forms, not vendors; choose over expense-approval-queue when approving one funded batch.',
  category: 'Workforce Finance',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'BottomSheet',
    'Button',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
