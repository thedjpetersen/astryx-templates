// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Selvage — Living Fit Profile',
  description:
    'Know your size in every brand from three measurements. A tailor’s dress form wears a yellow tape at the chest, waist or hip; pulling the long tape below it changes the number, and the form itself fills out or slims to match. Six woven garment labels, each stitched in its own brand’s style, flip over to a new size letter the moment the tape crosses that brand’s line, with a plain word for how it will feel. Opening a label shows its size chart against your chest and lets you say what you really wear there. Choose it for a personal measurement that rewrites many results, not for a product page.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
