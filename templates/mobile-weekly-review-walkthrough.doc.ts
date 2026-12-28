// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sevenfold — Weekly Review Walkthrough',
  description:
    "MOBILE weekly review done one card at a time, Sevenfold. A paper fan has seven folds, one for each part of the review, each with its number left and colouring in as things are decided. Below it is a single large card with a small drawing, and four answers under the thumb: let go, hand off, later, do it. Cards can also be swiped away, do it to the right and let go to the left. Letting go of a project takes its old tasks with it and their fold empties at once. Every answer can be taken back, and folds can be done in any order. When the fan is full the screen becomes four short lists of what was decided. Works in light and dark. One 430px column at every width. Choose over task lists when a person has to make many small decisions in one sitting and see the end coming.",
  category: 'Mobile',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
