import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Waste Route Exception Board',
  description:
    'Collection day on an SVG neighborhood map: over 400 houses fill in as four trucks pass through the alleys, and problem homes stay red until they are sorted. Opening a problem (blocked alley, missed pickup, overfull, contaminated, or broken cart) works out the shortest detour for each truck and its new finish against the 4:30 cutoff, and draws it on the map. Send a truck back, move the stop to tomorrow, or leave a notice; truck finish times follow, and every choice can be undone.',
  category: 'Operations - Waste Route Exception Board',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
