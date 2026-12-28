// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wayline Scout — Radial Quick Menu',
  description:
    "Phone-first trail map for logging what you find. Holding the map fans five choices around the finger; sliding onto one and letting go logs it there, and the fan turns away from nearby edges. A round button opens the same menu for tapping or the keyboard. The contour map pans, and each find's mile and elevation are read from the trail and terrain. Finds list in a bottom panel where they can be shown or removed with undo. Choose for quick marking at a point on a canvas; not for turn-by-turn navigation.",
  category: 'Mobile',
  componentsUsed: ['Icon'],
} satisfies AstryxPageTemplate;

export default template;
