// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Astryx: Overlay and Feedback Gallery',
  description:
    'MOBILE reference for the eight ways to put something on top of a phone screen: bottom sheet, menu, alert, toast, banner, popover, full screen and progress. A two-column gallery draws each one as a small phone with the overlay in blue and the screen underneath in gray, filtered by whether it offers choices, needs an answer or only tells you something. Opening one gives a live list of trips to try the real Astryx overlay on, when to use it, how it closes, what happens behind it and what to use instead. A stack of six plates shows what goes on top of what. One 430px column at every width. Choose over mobile-chrome-gallery when the subject is what appears over a screen rather than its bars, and over bottom-sheet-snap-explorer when every kind of overlay is needed.',
  category: 'Mobile',
  componentsUsed: [
    'AlertDialog',
    'Banner',
    'BottomSheet',
    'Button',
    'Dialog',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'ProgressBar',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
