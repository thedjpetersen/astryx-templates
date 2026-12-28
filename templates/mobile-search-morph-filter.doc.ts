// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Search Morph & Filter',
  description:
    'Tonight’s neighborhood, drawn as streets of little shopfronts. Every place is its own facade with an awning, a window that shows what it serves and lights that are on, or shutters that are down when it is closed; rooftop places have string lights on the roof. The search button stretches into a full field with recent searches, matches underline as you type, and four filters send the shops gliding to new spots on the street. Tapping one opens its hours and walking time. Choose it for browsing and narrowing a small local set, not for a map or a dense results table.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'ToggleButton'],
} satisfies AstryxPageTemplate;

export default template;
