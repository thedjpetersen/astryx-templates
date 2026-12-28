// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Vanward: Moving Day Command',
  description:
    'MOBILE moving day plan for Vanward at 1:40 PM with the keys due at 5:00. The answer comes first (You’re 30 minutes behind), over a truck cut open so the fridge, couch, boxes, and plant appear as they are loaded, and one bar of the afternoon against the deadline. Jobs run in four stages and some wait on others: finish taking the couch apart and loading it unlocks. When you are behind, the dock finds time: a BottomSheet of things you could live without, what each costs, and the new finish time as you switch them. Everything can be undone or put back. One 430px column at every width. Choose over mobile-date-night-builder when a deadline is at risk, and over mobile-parking-session for a plan with dependencies.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
