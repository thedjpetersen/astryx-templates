// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Whirlet — Vacuum Zone Runner',
  description:
    "MOBILE robot vacuum planner, Whirlet. The top is a furnished floor plan seen from above, with more dust on the floors that have waited longer. Tapping a room adds it, numbered in the order tapped; the list underneath repeats the order with minutes and power for each. A BottomSheet sets power, a second pass and sooner or later in the run. Sending it off drives the robot along a real route, out of its dock, through the doors and up and down each floor, going under furniture and leaving clean floor behind it, with progress per room, pause and call home. Floors have light and dark sets. One 430px column at every width. Choose over smart-home dashboards when several rooms have to be ordered on a map and then watched.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
