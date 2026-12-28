import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Retention Policy Center',
  description:
    'Retention policy console. Ten kinds of record sit as bars on one time axis from 30 days to 10 years, with hatching where a legal hold keeps records past their limit and the number the next run will delete at the end of each row. The 480px end panel charts the chosen record by age with the limit as a line through it; moving the Slider recolors what would be deleted, counts it in records and gigabytes, and moves the bar on the axis before anything is saved. Tax and labor law set a shortest time that cannot be saved below, a saved limit can be undone, and the next deletion can be paused. A Holds view releases a legal hold through an AlertDialog that says how many records that sets free. Below 1100px the record opens in a Drawer. Choose it when the question is how long to keep data and what deleting it costs.',
  category: 'Security - Retention Policy Center',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
