// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slate — Wiggle Grid Editor',
  description:
    "MOBILE home screen that can be rearranged, Slate. Twenty-three original app icons on a four by five grid with a four-place dock, over a drawn desert. Holding an app or pressing Edit makes them wiggle; dragging one makes the others move out of its way, across the grid and in and out of the dock, which shakes when it's full. Tapping an app while editing opens a BottomSheet with four arrows and a dock button, so everything a drag can do can be done in steps and from a keyboard. The minus takes an app off with an offer to put it back, and the plus holds everything taken off. Outside editing, tapping opens the app and clears its badge. Dusk wallpaper in light, night in dark; wiggling stops for reduced motion. One 430px column at every width. Choose over sortable lists when things sit in a two-dimensional grid with a second, limited place to put them.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
  ],
} satisfies AstryxPageTemplate;

export default template;
