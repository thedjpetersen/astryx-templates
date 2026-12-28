import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Independent Bookshop & Listening Room',
  description:
    'Website for a bookshop that also sells records ("Side Two"). The hero is the staff-picks shelf: pull out a spine and it turns to show its cover, and the person who chose it tells you why on a handwritten card. Filter the shelf by kind and by mood, and hold a copy at the counter. Below it: a month of author readings and vinyl nights where you save seats in a drawn listening room and see yourself sit down, and a special-order slip that writes itself as you type. Choose it for bookshops, record stores, comic shops, and other places run on recommendations.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'IconButton', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
