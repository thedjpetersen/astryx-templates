import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Boutique Inn & Bed & Breakfast',
  description:
    'Website for a four-room island inn ("Gull House"). The hero is the house on its headland, and pressing a lit window takes you to that room. Each room is an architect’s drawing with real measurements that flips between elevation and floor plan. A month calendar shows the price of every night, works out the stay as you pick arrival and departure, and refuses ranges that cross a booked night. Also has a breakfast that depends on when you wake up, and three walks drawn on a contour map with their climbs. Choose it for inns, guesthouses, cabins, and small hotels that take direct bookings.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'SegmentedControl', 'Slider', 'Switch', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
