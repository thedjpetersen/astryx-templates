// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Parceline — Route Manifest',
  description:
    'A delivery driver works through the day from the van. The van is drawn in cutaway with all twenty-nine remaining parcels stacked inside, and the next stop’s parcels glow by the back doors; slide to deliver and they leave the van, the next address moves up in very large type and the clock improves or slips. Notes, gate codes and the time window sit with the address, a stop that fails goes to the end of the day with a reason, and any later stop can be pulled forward. Choose it for a worker moving through an ordered queue, not for a customer watching a delivery arrive.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'EmptyState', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
