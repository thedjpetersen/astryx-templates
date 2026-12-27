import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tabbed Dashboard',
  description:
    'Storefront analytics with a header TabList switching Overview, Traffic, Revenue, and Quality in one frame. Each tab has its own headline stats and a fitting visual: purchase funnel, weekday-by-hour heatmap, product treemap, and error timeline with a working issue list. One reporting-window Selector drives them all.',
  category: 'Dashboard - Tabbed',
  componentsUsed: [
    'Badge',
    'Button',
    'Card',
    'Heading',
    'HStack',
    'Layout',
    'SegmentedControl',
    'Selector',
    'StatusDot',
    'TabList',
    'Table',
  ],
} satisfies AstryxPageTemplate;

export default template;
