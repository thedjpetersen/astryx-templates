import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Filterable Dashboard',
  description:
    'Revenue explorer with a dockable filter panel: a month-range brush over a histogram plus region, product, and health facets with live counts. Filters drive the summary, stacked monthly revenue chart, and sortable account table, and show as removable chips. Accounts open in a Drawer; on narrow viewports the filters do too.',
  category: 'Dashboard - Filterable',
  componentsUsed: [
    'Badge',
    'Button',
    'Card',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'HStack',
    'Icon',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'Selector',
    'StatusDot',
    'Table',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
