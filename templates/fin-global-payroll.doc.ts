import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Global Payroll & Entities',
  description:
    'Payroll across eight countries on one clock: a timeline where each country’s lane shows its local night, the time left to approve and payday, sorted by cutoff, above a cost chart that splits every country into take-home, taxes, social insurance and employer cost. The end panel has the picked country’s countdown in both time zones, its money split, a 30-day exchange rate line with a lock switch, and Approve. Amounts switch between dollars and local currency. Choose over fin-payroll-run when approving several countries with different cutoffs and currencies rather than checking one run person by person; choose over scheduled-jobs-manager when the deadlines are payroll cutoffs, not cron jobs.',
  category: 'Workforce Finance',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
