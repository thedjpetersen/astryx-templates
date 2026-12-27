import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Table with Linked Chart',
  description:
    'Retail sales workbench linking an interactive SVG multi-series line chart to a sortable product table: metric tabs double as a live summary strip, hovering or pinning a row, line, or label highlights that product everywhere, a week cursor on the chart drives a table column, and category, search, and last-year comparison apply to both.',
  category: 'Table - Chart',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
