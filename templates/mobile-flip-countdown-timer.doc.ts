// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Flip Countdown Timer',
  description:
    'MOBILE focus timer for Flipfocus that is mostly four enormous split-flap digits, minutes over seconds. Each digit is two halves that fall and land in 3D, and a digit with further to go flips through the ones between; at zero the flaps spell DONE. The hinge between the rows holds one tick per minute. Focus 25, Break 5 and Deep 50 each flood the whole screen with their own color in light mode and light the digits in dark mode. Play and pause, five minutes more or less, start over, and a shortcut to the last five seconds to see the ending. Finished sessions add to a bar chart of the week in a BottomSheet. Reduced motion swaps digits without flipping. One 430px column at every width. Choose over mobile-focus-blocklist-timer when the clock itself is the show.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
