// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Broadcast Rundown Console',
  description:
    'The producer’s desk for a live half hour of evening news, and it is really running. Two monitors show drawn pictures of what is on air and what is next, beside a clock, the time left in the story, one big button to go to the next story, and a verdict on the whole show: on time, short, or over by so much, with the story to drop that fits the hole best. Under them the whole show is one strip against a dashed line it must not cross. The rundown has a red row for the story on air, lengths, start times worked out again every second, and the latest each story can start and still come off on time. The chosen story shows its script fading as it is read, its cues, and controls to stretch, trim, move or drop it. Space goes to the next story. On phones it is one column with the script opening under the story you press. Choose over festival-screening-grid when there is one line of time that must end on the second, and over live-stream-viewer when the person is running the show, not watching it.',
  category: 'Media, publishing & live-events production',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
  ],
} satisfies AstryxPageTemplate;

export default template;
