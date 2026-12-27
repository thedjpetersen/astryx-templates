import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'API Platform Landing',
  description:
    'Landing page for a shipping-rates API ("Parcelrate") where the hero is the request. Size a cardboard box with sliders and the drawing, the measurements, the code in three languages, and the carrier prices all follow; the price you choose prints on the label. Below it: four endpoints with sample responses, a price-per-call chart with a logarithmic volume slider, a ninety-day uptime strip that explains its bad days, and a packing-tape footer. Choose it when an API is easier to understand as a thing you can change than as a code sample.',
  category: 'Marketing - API Platform Landing',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'StatusDot',
  ],
} satisfies AstryxPageTemplate;

export default template;
