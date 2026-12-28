// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Snagline — Venue Punch Walkthrough',
  description:
    "MOBILE pre-opening walk of a hired venue, Snagline, two days before a conference at Riverside Hall. The top is the building with its roof off, drawn in three dimensions, with a pin in everything that's wrong: red stops you opening, amber is before the day, white is if there's time. The room you're in is lit and its pins are numbered to match the pictured list below. Tapping the floor opens a BottomSheet to file something there: what it is from eight drawn pictures, where exactly, how much it matters and who fixes it. Rooms are walked in order. The handover splits what's open between the venue and your team, names what still blocks opening, and takes a drawn or typed signature once nothing does. Works in light and dark. One 430px column at every width. Choose over checklist templates when faults belong to a place and two parties share the fixing.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
