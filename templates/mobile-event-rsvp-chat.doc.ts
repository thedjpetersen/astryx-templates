// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Kindling — Event RSVP Chat',
  description:
    "A group chat that is the event page. A night-beach header seats each person who says yes around a bonfire and makes the fire bigger, up to the six needed to book the pit. The thread holds a live time poll with heat bars and an RSVP card, and the composer sends real messages. The plan sheet repeats the RSVP control in sync, shows all eight friends' answers, nudges the two who haven't replied (they type, then answer) and unlocks booking at six. RSVP changes and the booking can be undone. Friends and scene are original SVG. Choose it for many people coordinating toward a threshold in a conversation; for a two-person payment use mobile-p2p-payment-flow.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
