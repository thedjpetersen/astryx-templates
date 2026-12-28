// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Firstlight: Morning Briefing',
  description:
    'MOBILE morning paper for Firstlight, cut to the minutes you have. A half-risen sun is the control: one ray per minute, inked by section, with a knob to drag from 4 to 20. An editor’s order gives every story a summary before any gets its full length, so the paper resets as you drag and the headline promises an end (15 minutes, done by 8:15). Each story can be made longer or shorter on its own, and the page says when that goes over. Reading one in a BottomSheet puts its rays out. Full stories carry a small print-style picture. One 430px column at every width. Choose over mobile-newsletter-triage when the app edits for you, and over mobile-longread-queue for news with a finish time.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
  ],
} satisfies AstryxPageTemplate;

export default template;
