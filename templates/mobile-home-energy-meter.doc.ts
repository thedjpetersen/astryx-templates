// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wattling — Home Energy Meter',
  description:
    'MOBILE home energy meter with one timeline from 4:00 to 7:00 PM. The house is drawn cut open, with a cable to each appliance that thickens and speeds up with its draw. Drag the stacked chart to any minute and the sky, the cables, the total, the running cost and the ranked list all move to it; Back to live replays what was missed. A list of what switched on or off jumps to each moment, and one suggestion moves car charging to cheap hours. One 430px column at every width. Choose over mobile-banking-home-insights when what you scrub is time on one live signal; choose over grid-feeder-console for a household and a phone.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading', 'Icon', 'Switch'],
} satisfies AstryxPageTemplate;

export default template;
