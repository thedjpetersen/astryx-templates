// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Skylark — Gesture Coach',
  description:
    "MOBILE inbox for Skylark that teaches its own four gestures by having you do them: swipe left to archive, hold to pin, pull down for new mail, pinch to fit more in. Each lesson lights up the row it is about and loops a ghost fingertip over it; the real gesture has its real effect, a check draws on, and the coach turns to the next lesson. Do it for me performs the move for anyone who can't, Skip is recorded as skipped, and every gesture also has an ordinary button. A trackpad pinch works too. Afterwards all four stay live, with undo on archive. Reduced motion swaps the ghosts for diagrams. One 430px column at every width. Choose over mobile-pull-refresh-inbox when the subject is learning several gestures rather than one of them.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
