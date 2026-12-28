// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Claims Adjudication Workbench',
  description:
    "Health-plan examiner's desk for claims held before payment. A queue of held claims on the left; in the middle a flow drawing of where every billed dollar goes (plan, member, contract discount, not covered) above service lines with a pay or deny choice on each; on the right, coverage checks, money set aside, and a dot strip placing this clinic among similar ones. One settle() function applies copay, deductible and coinsurance, so denying a line redraws the flow, the table, the reserve bar and the queue total together. Approval stays off until every warning is answered. Choose over transactions-ledger when each amount has to split into who pays what; choose over expense-approval-queue when policy rules decide the money, not a manager; choose over fin-invoices-billpay for medical claims, not supplier bills.",
  category: 'Insurance - Claims Adjudication',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
