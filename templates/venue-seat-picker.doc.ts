import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Venue Seat Map Picker',
  description:
    'Concert hall seat picker. A plan of more than 700 seats in a main floor, side balconies and two curved balconies, colored by five prices, sits beside a drawn view of the stage from the seat under the pointer. The view is worked out from that seat’s real place and height, with the organ, the orchestra, the conductor, the balcony rail and the heads of the rows in front. Price buttons filter the plan, a party size and Find the best pick the best seats side by side, and tickets, fees and the total update with each click. Arrow keys walk the seats. On phones a tap zooms in, the next tap picks, and the total stays pinned to the bottom. Styled with StyleX, so the build needs a StyleX compiler. Choose over booking-availability-picker when people pick a place rather than a time.',
  category: 'Spatial - Venue Seat Map Picker',
  componentsUsed: ['Button', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel'],
} satisfies AstryxPageTemplate;

export default template;
