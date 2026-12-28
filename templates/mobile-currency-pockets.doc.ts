// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Denari — Currency Pockets',
  description:
    "A traveler's four currencies as a stack of engraved banknotes. Each note is a colored card with a trigonometric rosette, a landmark glyph (tram, bridge, longtail boat, torii gate), its balance, a today-against-plan bar and days left; tapping one opens it in place and switches the activity list below. The US dollar total is always the sum of the four pockets. The Spend sheet is a custom keypad that says what each amount leaves for today or how far over plan it goes, and the Exchange sheet shows both notes with a slider, target currency, rate and fee. Both write to the ledger and can be undone to the cent. Choose it for multi-currency envelopes with daily pacing; for paying another person use mobile-p2p-payment-flow.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
