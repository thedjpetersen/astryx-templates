// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Kindling — Icebreaker Lab',
  description:
    "MOBILE writer for a first message on a dating app. The message has blanks, and each is filled by tapping a photo from the other person's profile, so the message is made of things you noticed. A match under the bubble lights and grows with each detail, next to how often your own past messages with that many details got a reply. Three tones and other lines are one tap away; a sheet shows every sent message grouped by detail. One 430px column at every width. Choose over mobile-caption-ab-lab when the text is assembled from parts, not compared in two versions.",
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
