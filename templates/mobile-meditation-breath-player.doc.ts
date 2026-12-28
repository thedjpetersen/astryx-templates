// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Stillpoint: Breath Player',
  description:
    'MOBILE guided breathing player for Stillpoint. The breath is a hill: the ridge is drawn from the pattern of the current chapter and a sun rides it, swelling as you breathe in, with two words and a count above (Breathe in, 1). Four chapters each have a pattern and a sky; scrub them, skip 15 seconds, or play it live. A sounds BottomSheet draws what you turn up, so crickets bring fireflies, wind brings wisps, and rain falls. A second sheet lists the chapters by the shape of their breath. Dusk in light mode, night in dark mode. One 430px column at every width. Choose over mobile-cycle-phase-wheel for something that plays in seconds, and over a podcast player when pacing is the content.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Heading',
    'Icon',
    'IconButton',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
