// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Grid Feeder Console',
  description:
    "Substation switching console during an outage. A drawn one-line diagram traces power from each closed breaker through section switches and ties, and every line takes the color of the feeder that supplies it, so a backfeed is visible at a glance; dead sections are dashed and count the customers out. Picking any switch previews who gains or loses power and what each feeder's load becomes, and refuses with a reason when it would energize the fault or join two live feeders. A step-by-step plan restores the healthy section, a load switch replays everything at the 6 PM peak and swaps in a safer plan, and once the crew clears the fault the plan becomes the way back to normal. Load meters under each feeder mark the limit, and every action is logged. On phones the diagram turns on its side. Choose over incident-console when the screen must draw live equipment and interlocks, not triage a list; over ev-site-power-console when power is rerouted between feeders, not divided among chargers.",
  category: 'Tools - Grid Operations',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
