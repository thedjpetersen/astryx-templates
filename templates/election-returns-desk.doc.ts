// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Election Returns Desk',
  description:
    'Live election night for an invented state. The count so far sits above a county map that shows who leads, swing arrows since 2022, or circles for votes still to come; a time control plays the night from 8 PM to 1 AM as counties report in batches. Beside it, a needle turns the counted votes into a chance of winning, a call desk unlocks only when the trailing side wins fewer than 1 night in 200, and every county lists its lead, share counted and votes left. Three races, two sides in violet and gold instead of party colors. Choose over climate-risk-asset-map when regions report over time and one total decides; choose over kpi-dashboard when the question is whether it is safe to announce a result.',
  category: 'Public Sector / Elections',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
