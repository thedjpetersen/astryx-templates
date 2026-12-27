import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'CTA & Banner Showcase',
  description:
    'Five working call-to-action banners for a flower bulb company ("Polder"), shown one at a time at full size above a strip of live thumbnails: a tulip field that opens as you type your email, a planter you fill with a Slider that reprices the order, a parcel belt under a running countdown, a slim announcement bar that opens for dates and can be closed and brought back, and a gift whose headline and tag are made from the name you type. Flower color is one shared setting that repaints all five and their thumbnails, and a Phone preview lays each banner out from the width of its own stage. Choose it over pricing-plans when the page sells with a banner rather than a tier comparison; choose it over notification-center when the message is marketing on a page, not a notice inside an app.',
  category: 'Marketing - CTA & Banner Showcase',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
