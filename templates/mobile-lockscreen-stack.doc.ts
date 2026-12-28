// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Moonrise — Notification Stack',
  description:
    'MOBILE lock screen over a moonrise, with six notifications piled at the bottom. Tapping the pile fans it out while the clock shrinks to make room; dragging a card left or using its button clears it, and the rest close the gap. Clear all empties the pile, Undo brings it back, and tapping a card opens it with quick answers. The ridge stands in front of the clock. One 430px column at every width. Choose over swipe-triage-stack when cards are cleared from a list, not sorted one at a time.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
