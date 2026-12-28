// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Foothold — Rent vs Buy Coach',
  description:
    'Rent or buy, answered as a skyline. Ten years stand along a ground line: years when renting leaves you ahead hang below it in blue, and years when buying leaves you ahead rise as houses in clay. Drag along the years and the headline restates the answer in one sentence with the dollar gap. Sliders for price, down payment, loan rate and rent rebuild every house as they move, three what-if cards show the year each change would tip it, and homes can be saved, compared by break-even year and reopened. Choose it for one time-based either-or decision, not for weighing two offers side by side.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'Slider', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
