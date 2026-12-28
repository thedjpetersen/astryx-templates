// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Encore — Concert Night Companion',
  description:
    "Phone-first companion for the concert you're standing in. A two-ink poster carries the song playing now and a strip of the whole set, one block per song and as wide as the song is long. Tap when the next song starts, or say the band jumped ahead, and every start time, the finish and the time left for the last train move with it. Meet up has a floor plan with a pin that settles on the nearest landmark, friends' walks measured to it and a bottom sheet of places; Tonight answers whether you can stay for the encore and collects loved songs. Choose for a live event with a running order and a group; not for ticket sales or a music player.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
