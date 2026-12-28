// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wornwell — Resale Listing Composer',
  description:
    'Sell one thing you no longer wear. The overshirt hangs on screen with its price on a real swing tag; dragging along a row of twelve little shirts, each one a recent sale, rewrites the tag, how long it should take to sell and what you keep after fees. Mark a flaw by tapping the spot on the garment, name it, and it adds a close-up to the photo strip; the button at the bottom asks for the missing photos before it offers to list. Listing ends in a receipt you can take back down. Choose it for a guided single-item listing composer with price help, not a storefront or a photo library.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
