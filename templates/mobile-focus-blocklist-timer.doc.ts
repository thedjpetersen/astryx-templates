// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Bulwark — Focus Blocklist Timer',
  description:
    'MOBILE app-blocking focus timer for Bulwark. The dial is a round tower seen from above, built from 24 bricks of five minutes each; drag around it (or use arrow keys) to set 10 to 120 minutes. Longer sessions change the rules and the brick color: Gentle lets you choose what is blocked and leave freely, Firm at 50 minutes always blocks video and games, Locked at 90 blocks everything, and the last two ask for a typed sentence to leave early. Starting drops a portcullis over each blocked app icon; every try at one, scripted or tapped, leaves an arrow in the wall. The recap counts the tries by app. One 430px column at every width. Choose over mobile-flip-countdown-timer when commitment and blocked apps are the point rather than the clock.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
