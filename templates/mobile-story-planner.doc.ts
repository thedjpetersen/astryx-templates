// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Lume — Story Planner',
  description:
    'Plan a story that has to fit in one minute. The next frame plays large in the middle with its neighbors peeking in from the sides, and underneath sits the whole minute as a strip: every frame is as wide as its seconds, so the unused time is simply the empty end. Drag a frame along the strip to reorder it, pull its edge to change how long it lasts, or use the buttons below to nudge, lengthen, shorten and remove; play runs the story through in real time across both. A pill of faces shows who will see it and opens the close friends list, where each switch changes the count on the share button. Sharing and removing can both be undone. Choose it for ordering a short sequence against a hard time limit; for scheduling posts over a week use mobile-post-week-strip.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
