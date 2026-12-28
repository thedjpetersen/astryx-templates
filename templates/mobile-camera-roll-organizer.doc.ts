// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shoebox — Camera Roll Organizer',
  description:
    "Phone-first camera roll you empty by filing photos into albums. Unsorted photos run edge to edge by day in a mosaic that always fills its rows, with a one-tap suggested album beside each date. Select mode picks by tap or by sliding a finger across a row, stacks the picks in a tray, and opens a bottom sheet of albums (or a new one). Look-alikes compares near-identical shots, says why one is best and deletes the rest; Albums shows covers as piles of prints; a full-screen viewer steps through photos, loves them and files them. Every move can be undone and updates all three tabs. All 47 photos are drawn in SVG. Choose for sorting a media library by batch selection; not for a feed or a single-image editor.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
