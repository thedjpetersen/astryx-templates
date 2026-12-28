// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Foyer — Arrival & Room Key',
  description:
    'MOBILE hotel arrival in two steps. First the hotel front, where the free rooms are tags on their real windows; picking one shows the room, its view and its price. Then your own door: hold the key to unlock, watch the ring fill, and the door swings open onto the room you chose, locking itself again after eight seconds. Under it are the wifi, the checkout time, a bill worked out from the room, and things to have sent up. One 430px column at every width. Choose over mobile-parking-session when the flow ends in a physical action, not a running meter.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
