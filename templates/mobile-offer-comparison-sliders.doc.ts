// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Paritas: Offer Comparison Sliders',
  description:
    'MOBILE comparison of two job offers built around the point where one overtakes the other. The hero chart plots both offers against share growth and is itself the slider: dragging across it moves both totals, the headline, the mirrored bars for salary, bonus and shares, and the salary to ask for. Applying that ask lands the two on a tie. A period control switches between the first year, a typical year and all four; a bonus slider and a cost of living switch move the crossover. Tapping either offer opens a sheet to change its terms. One 430px column at every width. Choose over mobile-apartment-tour-scorecard when two options are compared in dollars under shared assumptions, and over mobile-tip-pool-split when nothing is being divided.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
