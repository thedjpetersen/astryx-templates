// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pylon — Gameday Tracker',
  description:
    'MOBILE second screen for a live basketball game, Cinder 84, Squall 81, with 6:42 left. A dock holds the whole game as one line, the chance of winning minute by minute; drag it and the score, clock, run, shot chart, play feed and player totals all go back to that moment, because everything is read from one list of plays. Watch it again from any point, or go live. The court plots every make and miss in team colors; tapping a player shows only their shots, and tapping a play jumps to it. The game is written once from a fixed seed. One 430px column at every width. Choose over desktop sports dashboards when the job is following and rewinding one game with a thumb.',
  category: 'Mobile',
  componentsUsed: [
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
