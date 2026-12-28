// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shuttlebee — Carpool Week Coordinator',
  description:
    "Phone-first carpool week for four families sharing one school run. A five-day board shows who drives each way; the chosen drive opens a street map whose route, stop times and van seating are worked out from where the driver lives, so changing the driver redraws all of it. Open drives can be taken, offered or passed to another family from a bottom sheet that lists whoever is furthest behind first, and Families counts drives given against an even share. Taking a drive updates the board, map, count, badge and updates list, with undo. Choose when a small group shares recurring duties and fairness matters; not for live vehicle tracking or ride hailing.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
