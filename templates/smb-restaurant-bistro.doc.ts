import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Neighborhood Restaurant & Bistro',
  description:
    'Website for a small neighborhood restaurant ("Odile", eleven tables on a corner). The hero is the bistro itself, drawn from across the street with its sign, awning, and lit windows. Below it: a seasonal menu you filter by vegetarian, gluten-free, or spicy, where pressing a dish pours its wine; a floor plan where you choose party size, day, and time, then pick your actual table and get an instant confirmation; the chef’s story; and hours with a walking map. Choose it when a restaurant needs a menu and bookings on one page.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'IconButton', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
