// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Coldframe — Garden Frost Guard',
  description:
    "MOBILE frost warning for a home garden, Coldframe. The top of the screen is the garden itself at night, six drawn beds under a sky that carries the temperature from 6 PM to 8 AM; drag across it and dusk, night and dawn pass while beds that can't take the cold frost over. Below, each bed shows how cold it will get against what it can stand. Covering a bed drops a hoop tunnel over it and buys six degrees; the potted basil goes indoors and appears in the shed window. One button protects everything at risk, and whatever was put on becomes tomorrow morning's checklist in a BottomSheet. The scene stays dark in both modes. One 430px column at every width. Choose over weather templates when a forecast has to become things to do tonight.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
