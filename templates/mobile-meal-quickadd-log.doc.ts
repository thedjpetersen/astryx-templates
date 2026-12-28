// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Forkful: Meal Quick-Add Log',
  description:
    'MOBILE meal log for Forkful. A butter-yellow table holds what is left for the day (1,089 calories left), a plate that fills with drawings of what you ate, and bars for protein, carbs, and fat. Pick a meal and one tap on a big food tile puts it on the plate; the count on the tile, the bars, and the total move together. A search in the dock covers all sixteen foods. Any logged food opens a BottomSheet to change the portion by halves, move it to another meal, or take it off with undo. Going over is said in words. One 430px column at every width. Choose over mobile-activity-rings-close when the day is built from things you add, and over mobile-list-input-gallery for a working product.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
