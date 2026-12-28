import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sponsorship Calendar',
  description:
    "A creator's July, one sponsor slot per publishing day. A money bar at the top splits booked revenue by brand against the monthly goal. Choosing an offer makes the calendar answer it: days that fit light up with Book this day, and days within two weeks of a rival brand name the rival. Booking adds the block, extends the bar and sets five due dates (brief, script, draft, live, paid) tracked as pips on the block and a checklist in the deal. Tablets put offers above the grid; phones turn the month into a list by week. Choose over calendar-month-grid when days are sold and rivals conflict; choose over grant-reporting-calendar when days are inventory, not deadlines.",
  category: 'Creator - Sponsorship Calendar',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
