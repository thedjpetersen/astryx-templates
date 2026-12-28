// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Activity Rings Close',
  description:
    'MOBILE fitness day for Cadence on Saturday, July 11: three concentric rings drawn with a gradient that runs past a full lap, a week of small rings to switch days, three totals that choose which ring the hourly bars show, and a dock that names the shortest walk that would close everything (22 minutes, worked out from what is left). Planning it opens a BottomSheet with a length slider and the rings ahead of time; logging it runs all three rings closed and can be undone. Replay runs the day again, and reduced motion goes straight to the result. One 430px column at every width. Choose over mobile-run-route-recap when the story is daily goals rather than one workout, and over mobile-meditation-breath-player when nothing is playing live.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'Slider'],
} satisfies AstryxPageTemplate;

export default template;
