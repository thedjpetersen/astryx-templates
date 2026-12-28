// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wrenling — Family Reading Log',
  description:
    "MOBILE bedtime reading log for two children, fixed on Friday, July 3. A garden shows fourteen nights: each plant is as tall as the minutes read, a missed night is a sprout, and the moon fills with the week's goal. Books stand on a shelf with a bookmark at the page reached. Logging tonight on a round minute dial grows a plant, fills the moon and moves the bookmark, with Undo. Tapping a night says what was read. One 430px column at every width. Choose over a habit tracker grid when a child should want to look at it.",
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
