// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Vertical Farm Rack Console',
  description:
    'Grow-room console that draws four racks of eight tiers from the front, with plants at their real stage and a wash on each shelf showing how far light, nutrients, or pH is from target. The tier panel shows growth, readings since midnight, lights, and watering, with one-tap corrections. Choose it for spotting drift across many physical slots. Built with Layout, SegmentedControl, Drawer, BottomSheet, Switch, and Button around custom racks, plants, and charts.',
  category: 'Tools - Vertical Farming',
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
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
