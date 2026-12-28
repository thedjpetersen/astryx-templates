// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Duesday — Invoice Chaser',
  description:
    'MOBILE triage for unpaid invoices. Nine invoices are coins on a line of days around the due date, sized by amount and colored by how late they are. The picked one sits below as a paper slip with the reminders already sent. The dock always holds the next message to write: friendly, firm or final, written for that invoice and editable. Sending, a promised date or a payment updates the total, the line and the order to chase, then brings up the next one, and each can be undone. One 430px column at every width. Choose over mobile-receipt-inbox when the money is owed to you and each row needs a next step.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
