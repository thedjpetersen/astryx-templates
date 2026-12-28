// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Bellwether — Credit Factors',
  description:
    "A credit score taken apart. The 713 dial is built from five arcs, each as wide as its factor's weight and filled by its health, over a grouped list of factors whose points add up exactly (300 + 185 + 91 + 68 + 41 + 28). Tapping a factor or its arc opens plain advice and a 12-month trend. The What if sheet is non-modal, so the dial, arcs, points and score change in view while you drag credit used or months paid on time, or close your oldest card; closing it puts today's score back. A quickest-win card opens the sheet with a suggested paydown already set. History has one scrubber across twelve months of score and factor health, and Alerts marks items read with undo. Choose it for one decomposable score with a rehearsal mode, not an accounts-and-transactions home.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Slider',
    'Switch',
    'Text',
  ],
} satisfies AstryxPageTemplate;

export default template;
