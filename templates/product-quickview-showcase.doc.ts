import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Product Quickview Showcase',
  description:
    'Eight-piece clothing lookbook that shows one quick look in three containers, switched with a SegmentedControl: in place (a full-width row that opens under the picked piece, with a pointer), a Drawer without a scrim that docks beside a still-live grid, and a Dialog. Garments are SVG drawings that repaint per color. The quick look carries color swatches, sizes with stock, garment measurements that change with the size, a fabric bar, and an email request for sold-out sizes. Previous and next work from buttons and arrow keys, and choices persist across all three containers. The bag is a Popover. Choose over storefront-browse to study or reuse the quick-look pattern itself; choose product-detail-gallery for a full product page.',
  category: 'Commerce - Product Quickview Showcase',
  componentsUsed: [
    'Button',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'Popover',
    'SegmentedControl',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
