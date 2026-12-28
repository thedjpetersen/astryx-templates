// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tidejar — Round-Up Goals',
  description:
    'Spare change you can steer. Three glass jars stand on a shelf, filled like water to how close each goal is, and every purchase this week carries a coin worth what it was rounded up by. Drag a coin into a jar, or tap the coin and then a jar: the jars bob, the coin changes color and the dates each goal will be reached all move. A one, two or three times control multiplies every coin, and opening a jar shows its balance with a one-time top up you can undo. Choose it for savings goals fed by many small transactions, not a full account home.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
