// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Trial Site Monitor',
  description:
    'Enrollment monitor for a clinical trial across eight hospitals. The top chart sets people joined against the plan and forecasts the finish date; below, each site is a small copy of the same chart on one shared scale, sorted by weeks behind. The chosen site has a pace slider that moves its own line and the whole trial’s finish date, the rules it broke with a report step for serious ones, and open questions about its records that can be accepted, asked again or nudged. Choose it for comparing sites over time rather than for one patient’s chart.',
  category: 'Scientific - Clinical Trials',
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
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
