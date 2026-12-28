// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pinbay: Parking Spot Memory',
  description:
    'MOBILE reminder of where the car is, with the garage drawn as five stacked floors. The saved level is painted, the floors above it lift away and the car sits in its space; below it are the landmarks to pass on the way back, last one first, each a small picture to tick off. Saying you found it files the spot under places you have parked and opens the same garage to save the next one: pick a floor, then a row and space, then tap landmarks in the order you walk past them. Clearing can be undone. One 430px column at every width. Choose over mobile-parking-session when the question is where rather than how long, and over mobile-store-aisle-finder when people draw the map themselves.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
