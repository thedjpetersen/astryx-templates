// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Crockpot Social — Potluck Signup Board',
  description:
    "Phone-first potluck table for one party. Four courses have five places each; claimed dishes are drawn from above and open places are empty plates. Claiming one opens a sheet that draws the dish as you type, notices when a neighbor is bringing the same thing, and records servings, vegetarian and nuts. Diet filters fade what doesn't fit, and your own dish can be changed or given up with undo. Choose for filling a fixed set of contributions; not for attendance or money collection.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
