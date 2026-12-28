// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Skyshed — Stargazing Tonight',
  description:
    'One night under one sky, all driven by a single time. Drag along the night, from sunset to dawn, and the picture above moves with it: the sky darkens through twilight, the stars turn, planets and clusters climb and set on their real arcs, the moon goes down, and clouds thicken where the forecast says so. The strip itself shows darkness, moon and cloud at once, with the best stretch outlined and a button that jumps to it. The list below is always in order of what is highest right now and says plainly when something is behind the trees or not up yet; tapping one jumps to its best moment and rings it on the sky, and the bell sets a reminder. Switching sites raises or lowers the tree line, and Red light turns the whole screen red on black to protect night vision. Choose it for planning a single night; for a forecast over several days use mobile-allergy-season-radar.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading', 'Icon', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
