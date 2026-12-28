// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'FAB Morph Composer',
  description:
    'MOBILE notes app for Fernpad built around one 64px button. Tap it and it grows into a compose card in place (one element, animated with clip-path) while its plus becomes the check that saves; hold it and Photo, Voice and Checklist fan out, with slide-and-release picking. The same four kinds sit in the open card, so the hold is never required. Notes live in a balanced two-column board of tinted cards: working checklists, voice notes with playable waveforms, and drawn photos. New notes spring in at the top; notes can be searched, pinned and deleted with undo, and closing the card keeps the draft. Reduced motion switches the morph off. One 430px column at every width. Choose over bottom-sheet-snap-explorer when the brief is a button that turns into a form.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
