// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Alderbank: Banking Home with Spend Insights',
  description:
    'MOBILE bank home on Friday, July 17. The balance sits on a leaf green top with an account switcher and an eye that hides every amount; under it a ring splits July’s spending into five categories around what is left of the budget. Tapping a slice or its name filters the payments below and swaps the middle of the ring. Opening a payment lets you move it to another category or leave it out of the budget, and the ring, the amount left and the comparison with June follow. Moving money checks the amount and changes both balances. One 430px column at every width. Choose over budget-tracker when the brief is a phone, and over mobile-biometric-checkout when the subject is the account rather than one purchase.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Selector',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
