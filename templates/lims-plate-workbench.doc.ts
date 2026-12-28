// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Aliquot Plate Workbench',
  description:
    'Bench scientist’s 96-well plate reader view. The plate is drawn as an object with a value and shade in every well, and pairs that disagree are linked in red. The standard curve is fitted on the page from whichever standards are switched on, so leaving out a bad one moves every result. The chosen well is traced across to the curve, both readings of its sample can be used or left out, and a dilution picker shows where a repeat would land. All 32 samples sit on one line against the normal range, and signing opens when nothing is left to look at. Choose it when the main object is a physical grid.',
  category: 'Scientific - Lab LIMS',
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
