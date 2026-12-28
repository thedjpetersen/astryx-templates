// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Aira: Allergy Season Radar',
  description:
    'MOBILE pollen radar for Aira in Maple Grove on Saturday, July 4. A six mile map of real fields around you has the wind blowing across it, and the fields upwind light up. Dragging the hour strip turns the wind and rewrites the headline (High until 7 PM), the field doing the most, and the best hour to go out. A switch per allergen (grass, linden, nettle, mold) takes it out of the whole day. Logging how you feel in a BottomSheet lands in a seven day strip next to that day’s pollen. One 430px column at every width. Choose over mobile-commute-weather-window when direction and personal sensitivity matter, and over mobile-bp-trend-log when exposure is forecast rather than measured.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
