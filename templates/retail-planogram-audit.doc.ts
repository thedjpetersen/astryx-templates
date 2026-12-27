import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Planogram Audit',
  description:
    'Store aisle audit built around three shelf bays drawn to scale in SVG, where every spot is a button and missing facings show as gaps. Pick a spot to count facings, say what is really there, fill it from the back room, or print a price tag, and the drawing, bay scores, and problem list update together. Problems are ranked by the sales they cost each day, chips single out one kind, a switch shows the plan, and a finish Dialog sums up the walk. One bay at a time on phones.',
  category: 'Commerce - Planogram Audit',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'Selector',
    'Switch',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
