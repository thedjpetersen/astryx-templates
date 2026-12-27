import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Product Features & Reviews',
  description:
    'Feature story and reviews for one mechanical keyboard, drawn key by key in SVG. The hero keyboard repaints in four colors and its keys go down as you type. Below it: an exploded view of seven layers with a lift Slider and a selectable parts list, a switch bench where a Slider pushes the key down through a cutaway and along its force curve, and a dark stage that trades backlight brightness against days of battery. Reviews have filterable star bars, three owner-rated scales (sound, weight, height), photo reviews, sort, switch and photo filters, helpful votes, and a write-a-review Dialog that moves the average. Price and Add to cart stay in the header with jump links. Choose over product-detail-gallery when features and proof sell the product more than its options do.',
  category: 'Commerce - Product Features & Reviews',
  componentsUsed: [
    'Button',
    'Dialog',
    'EmptyState',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'Switch',
    'TextArea',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
