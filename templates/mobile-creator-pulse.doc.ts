// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Glowline — Creator Pulse',
  description:
    "One day of a creator's numbers on a scrubbable clock. A full-width SVG area chart of 24 hourly view counts has a draggable, keyboard-operable playhead; everything else follows it: views so far, followers with an hourly bar spark, this hour against the average, and the post that is leading. Three moment chips jump to the first post, a mention and a reel drop. Four tabs share the same hour: Pulse, Posts (views split by post, always summing to the total), Audience (followers gained in four-hour bands, plus top cities) and Alerts, where reviewing an alert jumps the chart to its hour, clears the badge and can be undone. Post artwork is original SVG. Choose it when time is the main control over a metrics stack; for a balances-and-insights feed use mobile-banking-home-insights.",
  category: 'Mobile',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Text',
  ],
} satisfies AstryxPageTemplate;

export default template;
