// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Foyer — DM Request Triage',
  description:
    "A waiting room for message requests, one person at the door at a time. The door card shows an illustrated portrait, friends in common, how you're connected, account age and a blurred message you can read without the sender knowing. Swipe the card or use the Accept and Decline buttons in the thumb zone; the menu can defer or block (with a confirm). Segments split People, Brands and Filtered with live counts, a list mode selects several requests and decides them together, accepted people appear at the top of Chats, and every decision can be undone. Settings turn off blurring and spam filtering, which changes the queues and badge. Choose it for list triage with trust signals and batch actions.",
  category: 'Mobile',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'CheckboxInput',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
