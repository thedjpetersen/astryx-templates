// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Nightcap — Tonight Picker',
  description:
    'MOBILE movie night decided two posters at a time. Pick the one you would rather watch; it stays up and meets the next, until one is left. Bedtime is a real limit: anything that would still be running drops out, and comes back if you stay up later. Each person has one veto, a coin can settle it, and every step can be undone. It ends with a ticket showing the times, and lights you can dim. Eight posters drawn as original art. One 430px column at every width. Choose it for a group choosing one thing from a short list.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
