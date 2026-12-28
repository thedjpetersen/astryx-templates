// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fieldstone Market — Aisle Finder',
  description:
    'A grocery list that knows the building. The top of the screen is a floor plan with your walk drawn through it, from where you are standing to every item left and out to the shortest checkout line; the next item is a pin with its own picture. The dock at the bottom always holds that item with its aisle, shelf, price and stock, and one tap on Got it puts it in the basket, moves you on the map, redraws the walk and lowers the minutes. Stock is shown where it matters: low counts are flagged, and a sold-out item offers swaps from the same shelf with their price difference, or a skip. Tapping any item opens a drawing of the shelf with the product lit up. Every tick can be undone. Choose it for shopping inside one building; for street navigation use mobile-route-tracking-live.',
  category: 'Mobile',
  componentsUsed: ['Badge', 'BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
