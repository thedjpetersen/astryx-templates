// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Route Tracking',
  description:
    'Watch dinner cross town. A drawn city map fills the top of the phone while a scooter rides the actual streets from the restaurant to a pinned front door, trailing the road it has covered. Partway through, the bridge ahead closes: the old line turns to dashes, a new one draws around it and the minutes are recounted. The panel below keeps the time, the courier, quick messages and where to leave the bag, and turns into a doorstep photo with a rating when the food lands. Choose it for the person waiting on one live delivery, not for the driver working a list of stops.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
