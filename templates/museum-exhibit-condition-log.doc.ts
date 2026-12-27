// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Museum Exhibit Condition Log',
  description:
    'Condition check for museum objects before a loan: eight Venetian glass pieces drawn as SVG, numbered marks placed by clicking the piece, a daylight and ultraviolet switch that shows old repairs, a grade, and a sign-off that waits until every mark is reviewed. Humidity and light gauges with a two-week chart cover the case. Choose it for inspecting one object closely and recording what changed. Built with Layout, SegmentedControl, Selector, TextArea, and Button around custom artwork, pins, and gauges.',
  category: 'Tools - Museum Collections Care',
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
    'Selector',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
