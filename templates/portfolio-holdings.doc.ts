import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Portfolio Holdings',
  description:
    'Investor workbench: portfolio value with a scrubbable performance chart (1D to 1Y, optional market comparison), an allocation ring by type or sector that filters the table, and sortable holdings with trend lines and a gain bar around cost on one shared scale. The docked position shows the price against your average cost, each purchase, and an If you sell slider that works out proceeds, gain, and estimated tax from the oldest shares first. An account switch recomputes everything. Below 1200px the position opens in a Drawer.',
  category: 'Finance - Portfolio Holdings',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
