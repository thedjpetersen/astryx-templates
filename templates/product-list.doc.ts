import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Product List',
  description:
    'Outdoor gear catalog with a 264px faceted filter rail (category checkboxes with live counts, a price histogram over a range Slider, color swatches, stock and sale Switches) beside a responsive product grid or list. Products are custom SVG drawings that repaint when a swatch is picked. Includes a quick-compare tray and comparison Dialog that marks the best value in each row, a product detail Drawer, and a cart Popover with quantities and subtotal. Choose it for shopping or any browse-and-compare catalog with facets.',
  category: 'Content - Product List',
  componentsUsed: [
    'Badge',
    'Button',
    'CheckboxInput',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
