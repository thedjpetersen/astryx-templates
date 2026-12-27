// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'KPI Strip',
  description:
    'Four headline numbers for the top of a dashboard, each with a sparkline and a change marked good or bad for that metric. Choosing a number draws it against the previous period or the same time last year, with a readout that follows the pointer. Sizes to its container. Built with SegmentedControl and Selector around custom metric tabs and a comparison chart.',
  category: 'Operations',
  componentsUsed: [
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
  ],
} satisfies AstryxBlockTemplate;

export default template;
