// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Aviation Turnaround Board',
  description:
    'Gate timeline for one airport concourse: each aircraft is a bar with cabin work above and ramp work below, late departures push the next arrival at the same gate, and alerts offer a free gate to move to. The flight panel finishes or extends each phase and shows who is held up. Choose it for schedules where one delay causes another. Built with Layout, SegmentedControl, Selector, Drawer, BottomSheet, and Button around a custom timeline and phase pips.',
  category: 'Operations - Aviation Turnaround Board',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
