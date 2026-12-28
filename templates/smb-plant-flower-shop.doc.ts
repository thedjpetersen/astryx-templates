import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Plant Shop & Florist Storefront',
  description:
    'Storefront for a small plant shop and florist ("fern & sill"). The hero is a sunlit windowsill full of the plants for sale. Shoppers filter by how much light they have and whether a pet chews things, fill a bag, and choose same-day delivery by ZIP code or pickup. A care guide answers what is wrong with a leaf. A small “Customize vibe” bar lets the owner try a warmer palette, photos on top, or opening hours on the live page. Choose it for plant shops, florists, and garden stores, or to show how a site can be restyled in place.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'Drawer', 'DropdownMenu', 'Icon', 'IconButton', 'SegmentedControl', 'Switch', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
