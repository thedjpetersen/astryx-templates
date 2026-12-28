import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Payroll Tax Filings Tracker',
  description:
    'Payroll tax filings as an agency-by-quarter grid (IRS, federal unemployment and four states), with a July calendar and letters from agencies. The picked filing shows as a numbered paper form with the one thing it needs: file it, enter an account number, or read a letter. Letters open in a drawer with the notice, what it means and a ready answer; answering a rate letter reprices and unblocks its form, and filing stamps it. Choose over fin-payroll-run when the job is government forms, notices and due dates rather than paying people; choose over scheduled-jobs-manager when rows are legal deadlines with amounts.',
  category: 'Workforce Finance',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Drawer',
    'DrawerHeader',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
