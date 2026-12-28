import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Payroll Run Review',
  description:
    'Four-step payroll run: what changed (each flagged paycheck drawn as last time against this time, with one-tap answers), everyone’s pay (a sortable register whose rows open to every deduction and a bonus field), where it goes (a flow diagram from gross pay to team, IRS, state, 401(k) and health plan), and submit (debit, checks and pay timeline). One pay function feeds every step, and submit stays off until each change is checked. Choose over fin-global-payroll when checking one US run person by person; choose over fin-paystub-detail for the employer’s view; choose over expense-approval-queue when approving a pay run, not reports.',
  category: 'Workforce Finance',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'NumberInput',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
