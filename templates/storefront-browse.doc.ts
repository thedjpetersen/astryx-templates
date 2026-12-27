import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Storefront Browse',
  description:
    'Home-goods catalog where every product is an SVG drawing built from one base color, so choosing a finish in the filter bar repaints the whole grid. A strip of illustrated departments with live counts sits over a sticky filter bar (finish swatches, a price Popover with a histogram and range Slider, in-stock Switch, sort Selector) and a Measurements toggle that draws dimension lines on each object. The first result takes a 2x2 tile. Tiles have their own swatches, save and one-tap add; opening one shows a Dialog with next and previous, quantity and facts. The bag is a Drawer with quantities, subtotal and progress to free delivery. Choose over product-list when the catalog is editorial and image-led rather than spec-led with a filter rail.',
  category: 'Commerce - Storefront Browse',
  componentsUsed: [
    'Button',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Popover',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
