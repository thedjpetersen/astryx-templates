// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Prune — Subscription Audit',
  description:
    'Every subscription as a tile sized by what it costs, so the month’s spending can be read at a glance and the bold tiles, the ones barely used, ask to be cut. Tapping a tile opens the last 30 days of use as dots, the real cost of each visit, and four choices: keep it, move to a cheaper plan, pause for two months, or cancel, each with what it saves in a year. Decisions are drawn on the map straight away: a cancelled tile is hatched out, a downgrade hatches only the share you stop paying. The big monthly figure and the yearly saving follow, and nothing happens until the dock’s review sheet lists every change with its last paid day and you confirm; then the map redraws without them, with undo. It opens with three suggested cuts, which can be cleared. Choose it for trimming recurring costs; for watching prices use mobile-price-drop-watchlist.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
