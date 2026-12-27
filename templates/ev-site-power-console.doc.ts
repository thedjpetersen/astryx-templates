// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'EV Site Power Console',
  description:
    "Charging depot console where sixteen stalls share one grid connection. A stacked power bar shows what every van is getting; its handle is the grid limit, and dragging it (or using the arrow keys) shares the power out again, with the unmet demand hatched past the line. Below it a drawn site map runs cables from the grid through two canopies and an overflow lot, sized by load, to top-down vans filled to their battery level, with held-back, faulted, paused, and free stalls marked. The inspector forecasts the battery level at departure against the level the van needs, and offers charge first, pause, and restart, while a list tracks every van that will leave short. A site battery can add 80 kW. On phones the map is redrawn with one canopy per row. Choose over grid-feeder-console when one power budget is divided among chargers, not switched between feeders; over ramp-turnaround-console when the shared resource is kilowatts, not time.",
  category: 'Tools - EV Charging Network',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
