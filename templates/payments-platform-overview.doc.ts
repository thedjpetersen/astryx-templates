import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Payments Platform Overview',
  description:
    'Home screen for the fictional payments platform Ledgerline (indigo accent) that shows how much came in and where it went. A large volume figure and a smooth SVG area chart cover 7, 14, or 28 days against the period before, and reading across the chart shows any single day. Below, a river diagram runs from what customers paid to what is in the bank, arriving Friday, or settling, with refunds, fees, and disputes splitting off; refunds and disputes filter the payments list. Everything shares one ledger: taking a payment, refunding one from its Drawer, or answering a dispute in a Dialog updates the totals, and test mode swaps the whole ledger. On a phone the river becomes a list of bars. Choose over kpi-dashboard when the subject is money moving through a payments account, and over transactions-ledger when the reader is a business taking payments rather than a person reconciling a bank register.',
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
