// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pitchin — Group Gift Pool',
  description:
    'MOBILE group gift pool, for buying Dana an espresso machine together. The machine fills a glass, and the glass is the chart: its height is the $260 goal, each coffee-toned layer is one person at their true share, and the gap at the top is what is left. Chip in from a sheet with a dollar ruler you flick, which marks the amount that finishes the goal; the pledge pours a new layer, and Undo takes it back. People who have not pledged can be reminded. When the glass is full the one button in the dock turns into ordering the gift. One 430px column at every width. Choose over mobile-banking-home-insights when several people fund one goal and the surface changes once it is met.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
