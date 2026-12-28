// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Driftwood — Someday/Maybe Sorter',
  description:
    'A weekly sort for ideas you might do someday. Each idea is a slice of driftwood with one ring for every week you have kept it, and old ones weather from honey to grey. The slice sits on a card you can throw: right puts it in this week, left lets it go, down shelves it, and three thumb buttons do the same. Shelving asks when it should come back, by event rather than date: after the kitchen is done, at first frost, when the pile drops under eight. The Shelf tab stacks every shelved idea like firewood on its own plank, so a crowded one is obvious, and the Week tab holds what you chose plus everything you let go, each with a way back. Every move can be undone to the exact position. Choose it for sorting one item at a time into a few outcomes; for messages use mobile-dm-request-triage.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'EmptyState', 'Heading', 'Icon', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
