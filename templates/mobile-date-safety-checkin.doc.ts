// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Lightline — Date Safety Check-in',
  description:
    'A calm safety net for a date night. A night-harbor scene with a sweeping lighthouse beam carries the next check-in time; below it are a four-stop evening line, the venue and two guardians with when they were last updated. The thumb zone holds a press-and-hold button (pointer, Space or Enter) that fills a ring in 1.2 seconds and drains if released early. One completed hold moves the line, the time, both guardians and the scene, and the last one turns the harbor to dawn. Sheets cover what happens after a missed check-in step by step, texting a guardian the code word, staying 30 minutes later with undo, and past nights. Choose it for a live check-in cadence with people watching over it; for planning the evening use mobile-date-night-builder.',
  category: 'Mobile',
  componentsUsed: [
    'Avatar',
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'Text',
  ],
} satisfies AstryxPageTemplate;

export default template;
