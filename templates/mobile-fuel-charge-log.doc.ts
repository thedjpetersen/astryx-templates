import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Voltmile - Fuel & Charge Log',
  description:
    'MOBILE fuel and charge log for a plug-in hybrid, fixed at July 9, led by one number: what a mile cost this month, against last month. The log is a road drawn to distance, so the gap between two stops is as long as the drive between them, with gas and charge signs, month totals and miles. Costs stacks gas and electricity by month and ranks places by cents a mile, which makes gallons and kilowatt-hours comparable. Adding a stop fills a drawn tank or battery with a slider, or works the amount back from a $20 or $30 total, and checks the odometer. Stops can be opened, deleted and restored. One 430px column at every width. Choose over mobile-parking-session when the record is a running ledger rather than one live session.',
  category: 'Mobile - Fuel & Charge Log',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
