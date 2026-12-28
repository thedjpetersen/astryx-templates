import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Milestone Burnup',
  description:
    'Will the release make its date? A large projected date over a full-width SVG burnup chart: finished points stacked by workstream, a stepped scope line, a hatched band for scope added since the start, flags that explain each scope change, and a forecast band that runs to the launch date. Below it, the open work by workstream. Hide a workstream, cut an item or drag the pace slider, and the date, band and chart recalculate. Hover or use the arrow keys to read any week. Choose over roadmap-gantt when the question is whether work lands on time, and over kpi-dashboard when the page is about one release.',
  category: 'Planning - Milestone Burnup',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Layout',
    'Popover',
    'SegmentedControl',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
