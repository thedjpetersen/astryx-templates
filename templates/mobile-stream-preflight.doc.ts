// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Airlume — Stream Preflight',
  description:
    'The last minute before going live. The camera view fills the top so the streamer can see exactly what viewers will, with the sound level moving at its edge, and below it sit seven checks with the ones that would ruin the stream first: battery, music rights and a moderator, each with its fix on the row. The dock counts them as seven lamps; until all are lit the big button names what is left and takes you to it. Once they are, going live opens the camera to the full screen for a five second countdown with a cancel, then an on-air view with a clock, viewers and chat, and ending asks first. Connection and sound are drawn from fixed readings that keep moving. Choose it for a gated go or no-go moment; for picking a post time use mobile-post-week-strip.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
