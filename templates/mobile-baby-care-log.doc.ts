// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Moonpip: Baby Care Log',
  description:
    'MOBILE log for a newborn, made for one tired thumb and fixed at 1:58 PM on Thursday, June 25. The headline says what she needs next, worked out from how far apart her feeds run. Six days are stacked as 24 hour rows of sleep, feeds and diapers so the pattern shows, with today growing as you log. Three large buttons sit under the thumb: nursing runs a two sided timer that stays above the buttons, a bottle takes an amount, sleep starts and stops, a diaper is one tap. Everything lands in the day, the row and the headline at once, and can be undone. One 430px column at every width. Choose over mobile-bp-trend-log when events have a length and several people write them.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
