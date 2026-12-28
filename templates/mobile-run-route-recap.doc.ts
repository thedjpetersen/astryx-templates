// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pacelight — Run Route Recap',
  description:
    'One morning run, read by feel. The route is a thick ribbon in the shape it was run, colored from violet where the runner eased off to hot orange where they pushed, and the hill profile below wears the same colors at the same distances. Drag along either one and a single runner moves on both while pace, heart rate and height are read out at that spot. Splits underneath are bars that jump the runner to that kilometer, and sharing builds a poster from the route. Choose it for the story of one finished workout, not for a feed of activities or a live tracker.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
