// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Kestrel — Price-Drop Watchlist',
  description:
    "Phone-first price watchlist. The chosen item shows ninety days of prices with a line you drag to the price you'd pay; days under the line are filled and counted. Items sit under At your price or Still waiting according to that line, so dragging it past today's price moves the row. Items can be bought, dropped with undo, or added from a sheet. Choose when people set a threshold per item and wait; not for live trading or a shopping cart.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
