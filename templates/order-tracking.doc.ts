import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Order Tracking',
  description:
    'Live tracking for one parcel: a 432px panel with the answer (arrival time, stops away, four-stage bar, driver, drop spot, scan history, contents) beside a full-height map drawn in SVG. The map has two scales, today\'s delivery round through invented streets and the trip across a dot-grid country. One clock drives everything: the van moves on its own, a Slider replays the round or looks ahead, and Live returns to now. Picking a scan shows where it happened. Choosing a drop spot tells the driver and changes the delivery photo shown when the van reaches the door. A Dialog reports problems and a Banner confirms them. On phones the map sits on top. Choose over order-history-page when the subject is one parcel in motion; choose over a fleet or dispatch console when the reader is the person waiting.',
  category: 'Commerce - Order Tracking',
  componentsUsed: [
    'Banner',
    'Button',
    'Dialog',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'RadioList',
    'SegmentedControl',
    'Slider',
    'TextArea',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
