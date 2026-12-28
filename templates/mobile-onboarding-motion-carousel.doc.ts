// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Switchback: Onboarding Motion Carousel',
  description:
    'MOBILE first run for a hiking app, told as one walk. Four swipeable pages sit over a single landscape that is 1,560px wide: near and far hills slide at different speeds, the sun crosses the sky, the light turns to evening, and a hiker follows the trail to the summit, all worked out from how far the pager has scrolled. Swiping, the button, the dots and the arrow keys move the same pager. The last page asks how far you like to go; answering raises the flag at the top and suggests a first trail. Reduced motion changes pages at once. One 430px column at every width. Choose over story-progress-viewer when people set the pace themselves, and over mobile-meditation-breath-player when the motion introduces a product.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
