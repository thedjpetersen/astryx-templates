// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Lists & Inputs — Specimen Gallery',
  description:
    'MOBILE specimen page for lists and inputs, all of them working: rows in three heights, swipe actions with a menu beside them, expanding rows, a letter index, search with filters and an empty state, switch and stepper, checked fields, loading and show more. A measure button draws the height of every piece beside it, read from the page as it stands. The pieces share one farm-box app so they can be judged together. One 430px column at every width. Choose as a reference when building phone lists and forms; not a product surface.',
  category: 'Mobile',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Skeleton',
    'Switch',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
