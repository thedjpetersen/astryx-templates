import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Employee Pay Statement',
  description:
    'One employee’s paycheck as a torn-edge stub whose table is also a waterfall chart: each row’s bar starts where the last one ended, from gross pay down to take-home, with this check and the year side by side. A strip of all 2026 paychecks switches the stub, rows open to a plain explanation and the change since last time, amounts can be hidden, and a side panel shows the year split, the Social Security cap and a planner for the next check. Choose over fin-payroll-run for the employee’s own view; choose over payout-statements when the money is wages with taxes and deductions, not seller payouts.',
  category: 'Workforce Finance',
  componentsUsed: [
    'Button',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
