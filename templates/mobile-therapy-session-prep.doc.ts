// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tether — Session Prep',
  description:
    'MOBILE preparation for a therapy session. A week of seventeen moments hangs on one thread, high on good days and low on bad ones; slide along it to read each and bring it up. The fifty minutes are drawn to scale with real start times, so a full session looks full: topics grow and shrink by five minutes, and a new one borrows from the longest. Each topic has what you want from it, and the plan reads back as a short page to send. One 430px column at every width. Choose it for fitting topics into a fixed amount of time from a log of moments.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
