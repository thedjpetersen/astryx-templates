import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Performance Review Calibration',
  description:
    'The meeting where managers settle ratings: a nine-box where each face sits exactly at its rating, under a curve that shares the same axis and shows the usual shape. Dragging a face, or nudging it with arrow keys, bends the curve, leaves a thread to where it started, and fills or empties the pot of money for raises. Three promotion seats, a list of people to talk about, and a side panel with self, peer and manager opinions on one ruler, quotes and notes. Finish unlocks once everyone has been talked about and the raises fit. Choose over a table when people are judged against each other within limits.',
  category: 'Business - Performance Review Calibration',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
