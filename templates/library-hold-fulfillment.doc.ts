// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Library Hold Fulfillment',
  description:
    'Morning round for library holds: a shelf map with the walking route and one dot per book, a picklist grouped by shelf range, a check-in desk that takes a barcode and prints a hold slip, and a queue of reader notices to send. Missing books can be found, borrowed from another branch, or cancelled. Choose it for pick, check in, and notify work. Built with Layout, SegmentedControl, TextInput, Button, and EmptyState around a custom map, book spines, and slip.',
  category: 'Tools - Library Pick-Run Console',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
