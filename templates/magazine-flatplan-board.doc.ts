// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Magazine Flatplan Board',
  description:
    'All 48 pages of a magazine laid out on a table as facing pairs, to be shuffled until the issue is right. Every page is drawn as its own small layout, so stories and adverts are known by sight, with a bar in its section’s color and its page number underneath. Drag a pair onto another to swap them, or switch to single pages; or use earlier, later, swap left and right, and swap with. Page numbers belong to the place, so they never need redoing. After each move the board checks the rules of print: an advertiser who paid for a right-hand page gets one, a two-page advert faces itself, stories run in order, two adverts don’t face each other, and whisky doesn’t face a story about giving up drink. Pages in trouble get a red ring, and each problem comes with the nearest swap that ends it. The chosen pair is shown up close, sections can be lit one at a time, moves can be undone, and the issue goes to print only when nothing is wrong. On phones the problems come first and the chosen pair stays in a bar at the bottom. Choose over kanban or slide sorter templates when which side a page falls on matters.',
  category: 'Media, publishing & live-events production',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
