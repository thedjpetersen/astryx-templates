// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Chalkline — Tutor Session Notes',
  description:
    "MOBILE end-of-day write-up for an independent tutor, Chalkline. Each student has a slate board with a chalk line per topic running through the last three lessons to today; dragging the end of a line up or down rewrites the note home underneath in plain sentences. Pinned to the note are homework, the next lesson and the bill. Homework is a tick list suggested by the topics plus anything typed in. The next lesson is picked from a week that shows who already has each slot. The bill counts real minutes at an hourly rate, uses up prepaid lessons and can add what a family is behind. One button sends all of it, can be taken back, and moves to the next student; after the last there's a total for the day. Works in light and dark. One 430px column at every width. Choose over gradebook templates when one person teaches, reports, books and bills.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
