import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Brushing & Linking Metric Lab',
  description:
    'Brushing-and-linking explorer over 2,000 seeded bike-share trips where every chart is also a filter. A season histogram with two draggable handles zooms a linked dot-per-trip chart below it, joined by a shaded wedge; start-time and trip-length histograms have the same brush, and day and rider rows toggle. Each chart counts trips that pass every filter except its own, over faint bars for all trips, so relationships such as commute peaks and long weekend rides appear as you drag. Active filters show as removable Tokens, three starter questions set several filters at once, and four headline numbers compare the selection with the whole season. Brush ends are keyboard sliders; phones get one column with no sideways panning. Choose over dashboard-filterable when filters should be brushed directly on the charts, not picked in a panel.',
  category: 'Explorables - Brushing & Linking Metric Lab',
  componentsUsed: [
    'Button',
    'Heading',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
