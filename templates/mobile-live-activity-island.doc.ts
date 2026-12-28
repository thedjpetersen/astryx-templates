// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Activity Island',
  description:
    'MOBILE motion study of a live activity that lives in the black shape at the top of the phone. It follows a grocery delivery from twelve minutes away to the door: folded with a small progress ring, open with a street map and quick replies, opening by itself when the courier needs the front door, and folding when the bags arrive, ready to be rated. A panel below plays the delivery or drags it to any minute. It is one element that stretches between sizes. One 430px column at every width. Choose over live-activity-widget for a phone and for motion between states.',
  category: 'Mobile',
  componentsUsed: ['Heading', 'Icon', 'IconButton', 'Slider'],
} satisfies AstryxPageTemplate;

export default template;
