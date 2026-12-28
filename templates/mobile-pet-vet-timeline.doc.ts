// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Vettra: Pet Vet Timeline',
  description:
    'MOBILE health record for two pets on July 4, 2026, in which the line down the timeline is the weight chart turned on its side. Heavier is further right, a dotted line marks what the vet asked for, and every checkup, shot and sick visit sits on the curve with its weight beside it. What is coming sits above on a dashed stretch, with late shots in red. Today’s medicine is one tap with the last fourteen days above it; giving it uses a tablet, and when few are left a refill joins what is coming. Booking a time clears the warning. Each pet has an illustrated portrait and its own color. One 430px column at every width. Choose over mobile-baby-care-log when entries are months apart rather than hours, and over mobile-prescription-pickup when medicine is one part of a longer record.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
