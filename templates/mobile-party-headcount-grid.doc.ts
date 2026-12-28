// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Feastly: Party Headcount Grid',
  description:
    'MOBILE planner for a dinner of twelve, starting from the table seen from above: guests who are coming have a plate, maybes a dashed place, and people who can’t make it a chair pushed in. Below it a grid of guests by diet is edited cell by cell with counts pinned at the top. The Menu tab says who has too little to eat, names who each dish isn’t for and offers a swap that fixes it; the Shopping tab turns plates into amounts, marks what changed and ticks off what is bought. Every answer, diet and swap carries through all three. One 430px column at every width. Choose over mobile-group-gift-pool when the question is food rather than money, and over mobile-tip-pool-split when amounts follow from who is coming.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
