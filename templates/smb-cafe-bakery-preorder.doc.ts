import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Neighborhood Cafe & Bakery',
  description:
    'Website for a corner bakery ("Half Past Six") built around its morning. A clock you can drag from 6 am to 2 pm runs the whole shop: loaves go into the oven, come out onto the drawn shelves, and sell out, and the bake board says when each one is ready. Customers add bread, pastry, and coffee to a pre-order bag that only offers pickup windows after everything in it has been baked. Also has a wholesale inquiry dialog and visiting hours. Choose it for a bakery or cafe that sells out and wants people to order ahead.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'Dialog', 'Drawer', 'DropdownMenu', 'Icon', 'IconButton', 'Selector', 'Slider', 'TextArea', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
