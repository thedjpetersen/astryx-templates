// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cycle Phase Wheel',
  description:
    'MOBILE template. Cycle tracker built around one wheel: the month as a flower of 28 petals, colored by phase and longer on days that felt worse. Drag around it, or use the arrow keys, to look at any day. The day shows its phase in plain words, what usually happens then based on the last three months, days until the next period, and six feelings that cycle through none, a little and a lot and change the petal at once. Days to come show what is likely instead. A second tab has a grid of feelings by day and the length of the last three months. From 900px wide the wheel stays on the left while the day and patterns scroll on the right. Choose over mobile-bp-trend-log when time goes around rather than along, and over habit trackers when the past predicts the future.',
  category: 'Health, fitness and lifestyle',
  componentsUsed: ['Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
