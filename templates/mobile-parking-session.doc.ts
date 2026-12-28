// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Curbit: Parking Session',
  description:
    'MOBILE live parking session at 2:12 PM, with the three hours the street allows drawn as a ring of road. Dark road is paid for, the car sits at the present, and the end of the road is a handle: dragging it or tapping an amount adds yellow road, prices it across two hourly rates and moves the time to head back. Paying turns it dark and raises today’s receipt and the week’s total; leaving early works out what comes back and can be undone. The street sign opens the rules and the plate changes the car on the ring. One 430px column at every width. Choose over mobile-parking-spot-memory when the question is how long rather than where, and over mobile-fuel-charge-log when a session is running now.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
