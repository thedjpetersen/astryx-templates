// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Success Celebration Flow',
  description:
    'Sending money, told by a bird on a wire. A lark sits outside your window with the amount in a tag at its feet; hold the button and it crouches while the button fills, let go early and it settles back. Hold to the end and it flies the wire to the other person’s window, the sky warms, friends land beside it, feathers scatter, the balance counts down to the cent and the details below become a receipt. A tap on Send now or the keyboard does the same without the hold, and with reduced motion the bird is simply already there. From the finished screen you can take it back, send again, or save the receipt. The new balance always equals the old one minus the amount. Choose it for the moment after someone commits; for entering an amount and splitting it use mobile-p2p-payment-flow.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading'],
} satisfies AstryxPageTemplate;

export default template;
