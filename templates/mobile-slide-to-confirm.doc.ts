// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slide to Confirm',
  description:
    'A small shop’s checkout where paying means pushing your card into a reader. The bottom track holds a miniature payment card on the left and a card reader with its own little screen on the right; drag the card in and the reader takes it, reads it, and the order turns into a parcel on its way. Let go early and the card springs back. The amount on the reader is live: item steppers, delivery speed and tax all change it before you slide, and picking a different card swaps the one on the track. After paying, cancelling is a hold rather than a tap, with a fill that rewinds if released. Both gestures have a button path through a confirmation sheet and work from the keyboard. Choose it for any payment, payout or order that deserves one deliberate movement; for sending money to a person use mobile-p2p-payment-flow.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
