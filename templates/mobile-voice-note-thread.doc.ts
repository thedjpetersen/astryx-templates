// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Murmur — Voice Note Thread',
  description:
    "MOBILE conversation made only of voice notes, Murmur. Each note is one smooth shape, as long as it took and as tall as it was loud, apricot for Priya and violet for you, filling with colour as it's heard. Under the one that's playing are its words, lighting up in time; tap a word or drag the shape to move. Stopping at a moment quotes it above the microphone, and the answer you record is pinned to that spot, so tapping the quote plays it again. New notes play one after another, at one, one and a half or double speed. Hold the button to talk, or tap once to start and again to send, while your own shape grows beside it. Works in light and dark. One 430px column at every width. Choose over text chat templates when the messages are sound and replies need a point in time.",
  category: 'Mobile',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
