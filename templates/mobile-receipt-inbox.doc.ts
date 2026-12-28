// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shoebill — Receipt Inbox',
  description:
    "Phone-first receipt triage. A pile of paper receipts sits on a desk, already read, with one question at a time about the part that's unclear, marked on the paper. Once nothing is unclear, a button or a push off the top files the receipt, raises the share of the card statement accounted for and brings up the next one, with undo. Store and category can be edited in a sheet, and filed receipts are listed in another. Choose for confirming extracted document fields one by one; not for budgeting or invoice approval.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
