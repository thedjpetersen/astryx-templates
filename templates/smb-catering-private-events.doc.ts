import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Catering & Private Chef',
  description:
    'Website for a small caterer ("Plenty") where the price estimate is a table being laid. Pick a wedding, dinner party, or office lunch and set the guest count, and the drawn table grows to seat exactly that many while the total updates. Below it: a tasting menu for each occasion where courses switch on and off, and dishes swap when guests avoid meat and dairy, gluten, or nuts; the people who cook; and a month of open dates with an inquiry that sends the whole plan. Choose it for caterers, private chefs, supper clubs, and event venues.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'SegmentedControl', 'Slider', 'Switch', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
