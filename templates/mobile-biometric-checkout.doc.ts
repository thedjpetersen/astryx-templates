// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Biometric Checkout',
  description:
    'MOBILE checkout at Alpenglow Supply, a small mountain shop, ending in a wallet sheet that pays with your face. The bag has three drawn products with quantities, two delivery speeds and a total that follows. The sheet holds two cards you can swap, the order in three lines, and a face that is scanned, then turns into a check before the sheet drops away to a receipt. A work card asks for a passcode instead, with a keypad, four dots and a shake when it is wrong. Reduced motion keeps every state without the movement. One 430px column at every width. Choose over mobile-slide-to-confirm when paying is an identity check, and over mobile-p2p-payment-flow when buying from a shop rather than sending money.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
