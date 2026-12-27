import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Storefront Promo & Navigation',
  description:
    'Front page of an outdoor gear shop where offers, menus, search, and the bag work together. An offer bar turns through promotions, category menus open as a full-width sheet with links, best sellers, and an illustrated promotion, and live search shares the same sheet. Every menu link filters the product shelf, offer codes apply to the bag Drawer from three places, and a start Drawer drills through categories on small screens. All art is inline SVG. Choose it over storefront-browse for a brand landing page rather than a filterable product grid.',
  category: 'Commerce - Storefront Promo & Navigation',
  componentsUsed: ['Button', 'Drawer', 'DrawerHeader', 'EmptyState', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'TextInput', 'Toast'],
} satisfies AstryxPageTemplate;

export default template;
