// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Venn: Mutual Window Finder',
  description:
    'MOBILE scheduling for two on Venn. A week of evenings is seven columns: your time leans left, theirs leans right, and where they meet a solid block with a heart takes the whole column. Paint your hours by dragging and an evening can open up mid-stroke, with the count (3 evenings in common) and the list following. This week and next are separate. Pick an opening and a BottomSheet asks where, with three drawn places and the message as it will be sent; asking fills the heart and can be taken back. Arrow keys work the grid. One 430px column at every width. Choose over mobile-tonight-picker when two calendars have to agree, and over mobile-event-rsvp-chat before there is an event.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
