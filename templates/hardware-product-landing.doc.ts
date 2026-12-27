import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hardware Product Landing',
  description:
    'Store page for a desk air sensor ("Perch") drawn entirely from one piece of geometry. A slider pulls six named parts apart along one axis, and four bird-named colors repaint both the object and the page. Below it: a room you fill with people to see when the sensor chirps, a measured side view with specifications, an order desk that draws one, two, or four units and totals the price, a question list, and a footer where the four colors sit on a wire. Choose it for a physical product that needs an exploded view and a configurator without photography.',
  category: 'Marketing - Hardware Product Landing',
  componentsUsed: [
    'Button',
    'Collapsible',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
