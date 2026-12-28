// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Gatewise — Connection Dash',
  description:
    "Tight airport transfer on one phone screen (Munich to Helsinki, 38 minutes from landing to doors closed). An always-dark overhead-sign hero shows minutes to spare, a signal-yellow gate tile, and a bar that splits the 38 minutes into walk, tram, passport and gate legs plus whatever is left. An original SVG terminal map moves a you-are-here puck along the route, a four-stop checkpoint list shows live arrival times, and the thumb dock holds one big 'I'm at the tram' button. The clock moves only when a checkpoint is reached: a slow tram plus a gate change (B44 to K21) takes the buffer from 12 to 3 minutes short, redraws the map, and opens a bottom sheet of backup flights sorted by seats left, where a seat can be held, released or undone. Choose it for a time-race with a shared minute budget; for general transit browsing use mobile-transit-companion, and for a metered session use mobile-parking-session.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Text',
  ],
} satisfies AstryxPageTemplate;

export default template;
