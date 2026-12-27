import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tile Cartogram Metric Atlas',
  description:
    'Hexagon tile map of the 50 US states and D.C., shaded by a switchable metric (homes with solar, cost, permit time) and stepped through eight years with a slider or Play. The legend is the data: each state is a dot at its value on the color ramp, and its two handles dim everything outside the range on the map and in the ranking. Clicking tiles pins up to three states into a trend chart against the middle state, hovering finds a state in every view at once, and Size by homes turns equal tiles into a true cartogram. The docked panel shows the state being read with its rank on every metric, the trends, and a sortable ranking. The whole map scales to phone width, so nothing pans. Choose over fleet-node-status when the units have fixed geographic positions and the story is spatial distribution plus a linked ranking, not a positionless density grid; choose over portfolio-holdings when the comparison is regions on a map rather than rows in a table.',
  category: 'Explorables - Tile Cartogram Metric Atlas',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
