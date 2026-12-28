import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Offboarding & Access Revocation',
  description:
    'Offboarding workspace for one departing employee (Kestrel Labs, fixed Jul 16 2026): a twelve-day calendar where picking the last day moves everything; one lane for each account that ends when access is cut, with a menu to turn it off now, at handover, on the last day, or later; a turn-everything-off action confirmed by AlertDialog; handover tasks with owners that warn when an account was cut first; a laptop return tracked from label to erased; and a 360px final-paycheck calculator that prorates salary by day and adds unused vacation, commission, and expenses. Choose over hr-onboarding-flow when the person is leaving, and over fin-payroll-run when the pay is one final check rather than a company-wide run.',
  category: 'Workforce HR',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'CheckboxInput',
    'DropdownMenu',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'NumberInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
