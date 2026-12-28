// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Lugnut: Service Timeline',
  description:
    'MOBILE car maintenance for Lugnut where miles are the axis. A drawn wagon sits on a road you pull past it under a rolling odometer, with a tick at every past service and a signpost for each one ahead. Drag past today and the car drives into miles it has not done: the sentence (2 things due by 48,300), the signs, and the Coming up bars answer for that mileage. Log a service in a BottomSheet at a known price and its interval resets, a tick is planted, and the receipts total grows, with undo. A receipt jumps the road to its mile. One 430px column at every width. Choose over mobile-pet-vet-timeline when time is a ruler you scrub, and over mobile-subscription-audit when things wear out rather than renew.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
  ],
} satisfies AstryxPageTemplate;

export default template;
