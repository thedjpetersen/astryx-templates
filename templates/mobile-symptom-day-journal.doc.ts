// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Selo — Symptom Day Journal',
  description:
    'MOBILE pain diary you scrub. A drawn body glows where it hurt at the chosen minute, and the day underneath is a row of hills, one per symptom, as tall as it was bad. Drag along the day and the body, the numbers and the entry follow. Slide ten bars to change how bad it was, tap what was around (coffee, stress, poor sleep, screens), or tap the body to log something at that time, with undo. Three days, one of them empty. One color per place everywhere. One 430px column at every width. Choose it for one day of timed entries on a body, not for a cycle or a weekly report.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
