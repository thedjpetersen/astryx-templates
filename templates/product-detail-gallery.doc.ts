import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Product Detail',
  description:
    'Product page for one configurable watch, drawn as a parametric SVG. Dial, strap and case size repaint every view, thumbnail, bag line and owner photo. The gallery has five views (front with a sweeping second hand, side with its thickness, case back with the movement, lume at night, and on a wrist whose girth you set with a Slider) and a loupe that follows the pointer, a finger or the arrow keys. A sticky buy column holds the choices, price and stock per size; sold-out sizes switch Add to an email request. Below are measurements and reviews with filterable rating bars, a fit scale and owner photos that open in a Dialog. On phones, price and Add move to the Layout footer. Choose over product-features-reviews when the purchase decision is a configuration, not a feature story.',
  category: 'Commerce - Product Detail',
  componentsUsed: [
    'Breadcrumbs',
    'Button',
    'Collapsible',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Slider',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
