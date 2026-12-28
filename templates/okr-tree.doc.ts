import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'OKR Tree',
  description:
    "Company goals as a tree read from left to right: a company card with a progress ring and a tally, objectives, and key results, joined by curved lines colored by confidence. Drag a key result's slider or set its five confidence dots, and the rings, lines and tally roll up live. The tally filters the tree, objectives fold, a quarter switch shows a closed quarter, and a drawer holds each key result's history chart and a check-in form. Below 1120px it becomes an indented list with elbow lines. Choose over kpi-dashboard when the numbers add up to goals with owners.",
  category: 'Planning - OKR Tree',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
