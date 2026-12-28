// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sotto — Topic Mute Manager',
  description:
    "MOBILE topic muting shown as this morning's front page. Every topic is a block as big as its share of today's stories, with its headline and picture; quieting one folds it to a strip, the page gets shorter, and the story count and reading time fall. A sheet shows what you would miss and offers lengths, including one that ends when the story does. Quiet topics are listed with how much time is left, and everything can be undone or let back in. One 430px column at every width. Choose it for turning down kinds of content, not for unsubscribing from senders.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
