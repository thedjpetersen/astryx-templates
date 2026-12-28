// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Chat Micro-Motion',
  description:
    "Phone-first two-person chat built around how messages move. A sent message lifts out of the text field into place, the bubbles above take the bump and settle one after another, typing dots grow into the reply, a double-tap throws a small burst of hearts, and unsend folds the bubble away. A slow-motion button plays everything at a quarter speed, and reduced motion removes it. Tapping a message opens drawn reactions and unsend, so no action depends on a gesture; delivered and seen receipts follow the last message. Choose for a personal chat or as a motion reference; not for an AI assistant transcript or a team channel.",
  category: 'Mobile',
  componentsUsed: ['Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
