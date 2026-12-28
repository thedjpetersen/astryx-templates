// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Foldover: Newsletter Triage',
  description:
    'MOBILE newsletter triage for Foldover. Twelve letters sit in a stack of paper, one at a time, each under its sender’s own masthead, with twelve weeks of dots showing how often you open them. Swipe right or press Sunday to save one, swipe left or press Skip, or press Stop to end the sender and clear the rest of their letters. Saved ones thicken a drawn salmon Sunday paper; its BottomSheet lists the stories and minutes, takes them out again, and sets it to print Sunday at 8. Nothing asks for confirmation and every move has undo. One 430px column at every width. Choose over mobile-dm-request-triage when you sort reading rather than people, and over mobile-morning-briefing when you do the choosing.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
