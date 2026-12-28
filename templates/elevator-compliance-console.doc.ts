// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Elevator Compliance Console',
  description:
    'Elevator compliance console for a property owner, frozen at June 3, 2026: which of 17 elevators in six buildings may run, and until when. The hero is a skyline drawn to scale with every shaft and car, colored by where its yearly test stands (good, due within 90 days, in the 60 day grace, stopped by the city). Under it, one bar per elevator on a shared year of dates with a today line. The end panel holds the picked elevator: a plain verdict, the three repair steps for a stopped car, its shaft with open faults marked by floor, and its details. Logging a test, finishing a step or fixing a fault updates the skyline, bars, headline and tally at once, with undo. On phones the panel becomes a bottom sheet. Choose over building-access-review when the regulated things are machines with test dates, and over city-permit-inspection-route when the owner, not the inspector, is the user.',
  category: 'Property Operations',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
