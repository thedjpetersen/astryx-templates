// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Ramp Turnaround Console',
  description:
    "Pier board for aircraft turnarounds on one shared time axis. Each stand shows only the chain of jobs that sets its departure, the due time, and a hatched overrun when it is late; the selected stand opens into every job with its spare minutes and the links along the critical path. Drag the end of an unfinished job, or use the arrow keys, and the schedule solves again: the chain can move from fueling to catering, and the departure, the late count, and the callout follow. The inspector names the job holding the aircraft and why, lists ways to win time back with the minutes each one saves right now, and shows the vehicles on the stand with drawn glyphs and a tug to call. On phones stand names move above their bars. Choose over grid-feeder-console when rows are schedules that slide through dependencies, not equipment; over ev-site-power-console when the shared resource is time, not power.",
  category: 'Tools - Aviation Ground Ops',
  componentsUsed: [
    'Button',
    'Heading',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
