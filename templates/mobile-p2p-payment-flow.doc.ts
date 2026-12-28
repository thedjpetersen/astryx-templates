// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Zinnia Pay: Peer Payment Flow',
  description:
    'MOBILE money sending in which the people you pay are the petals of a flower. Home puts the balance in the middle and seven people around it, with activity below that can be paid again. Tapping a petal opens the amount, typed on a large keypad; adding people splits it, each petal shows its share, and tapping one puts the keypad on that share while the others take up the difference to the cent. A receipt sheet shows the total and the choice between arriving now for a fee or tomorrow for free. Sending blooms the flower, lowers the balance and adds to the activity. One 430px column at every width. Choose over mobile-biometric-checkout when money goes to people rather than a shop, and over mobile-tip-pool-split when the split is a few friends rather than a shift.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
