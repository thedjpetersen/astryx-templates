// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Dogear: Book Club Reading Progress',
  description:
    'MOBILE companion for a book club one week before it meets. An illustrated cover sits above the book seen from its page edge: twenty chapters as wide as they are long, read ones inked, four friends as bookmarks along the top and your own ribbon hanging below for you to drag. Where you are decides everything else. Conversations about later chapters stay blurred until you get there, pages a day are worked out for Saturday, and finishing a chapter from the dock opens the next talk. Opening a conversation shows its replies and takes yours. One 430px column at every width. Choose over a reading tracker when other people and spoilers matter, and over mobile-event-rsvp-chat when the talk follows a book.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
