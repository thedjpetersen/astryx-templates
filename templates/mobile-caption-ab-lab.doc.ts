// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Twofold — Caption A/B Lab',
  description:
    "Phone-first workbench for testing two captions on one post. The post renders as it looks in the feed, with the caption cut where the feed cuts it; switching between A and B slides the shared words to their new places and highlights the words only that side has. A side-by-side check reads just the part people see, a bottom sheet edits the caption against a cut-off meter, and a six-hour follower test fills in hour by hour, says when a lead is more than luck and puts the winner on the post. Drafts and Results tabs share the same state. Choose when two versions of short text compete; not for a scheduling calendar or a long-form editor.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'TextArea'],
} satisfies AstryxPageTemplate;

export default template;
