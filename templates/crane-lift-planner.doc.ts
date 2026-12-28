// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Crane Lift Planner',
  description:
    'Lift plan for setting a chiller on a roof: a to-scale side view with a lattice-boom crane whose hook you drag, a ground ruler colored by share of capacity, and a clickable load chart of boom length by radius. Boom, radius, counterweight, wind and rigging feed one calculation that drives the drawing, the chart, the capacity figure and six safety checks: limit, roof-edge clearance, room under the tip, sling load, casing and wind. A longer boom clears the roof but carries less, so the plan is a real trade-off. Above 75% an engineer must sign too, and any change clears signatures. Choose over grid-feeder-console when geometry decides the answer, not switching order; choose over climate-risk-asset-map when the drawing is one machine to scale, not a map.',
  category: 'Construction Engineering',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
