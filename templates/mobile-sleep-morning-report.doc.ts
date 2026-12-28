// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Somnary — Morning Sleep Report',
  description:
    'One finished night of sleep drawn as a dive: a full-bleed chart with four bands of color, Awake at the surface and Deep at the bottom, and the night traced through them from 11:42 PM to 7:08 AM. Drag the chart, use the arrow keys, or step with the two chevrons, and the period under the cursor lights up with its times, length and heart rate note. Below it, time in each stage is a bar with a tick at the person’s usual, and tapping a stage lists its periods, each of which jumps the chart there. The 84 score is broken into four factors with a plain reason for each, and a thumb dock asks how the morning feels and answers. Every total is summed from the same 14 periods. Choose it for a one-night report read on waking; for guided sessions use mobile-meditation-breath-player.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
