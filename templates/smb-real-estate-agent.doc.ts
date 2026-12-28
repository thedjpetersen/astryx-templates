import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Local Real Estate Agent Website',
  description:
    'Website for a neighborhood real estate agent ("Dot Marchetti") whose first screen is a street of seven drawn houses with yard signs that say for sale, open Sunday, or sold. Pressing a house jumps to its listing, a large front elevation with price, facts, and a candid note, filtered by For sale, Open, and Sold. Open houses join one Sunday walk that is numbered and routed on a map, with a short RSVP. A home value estimator draws the house as its size and condition change. Windows light up in dark mode. Choose it for solo agents, small brokerages, or rental offices with a short, local list.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'Icon', 'SegmentedControl', 'Selector', 'Slider', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
