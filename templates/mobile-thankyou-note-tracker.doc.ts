// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Gracenote — Thank-You Note Tracker',
  description:
    'MOBILE thank-you notes after a wedding, written one at a time at a desk. The gift stands on the card you are writing to thank someone for it; blank cards offer first lines, and the text is yours to edit. Seal and send turns the card into a stamped, postmarked envelope whose stamp is a picture of the gift, and it can be taken back. A tray of nine envelopes is the progress: an outline still needs words, a plain one is written, a stamped one is in the mail. One 430px column at every width. Choose it for a short stack of careful things to finish, not for fast inbox triage.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading'],
} satisfies AstryxPageTemplate;

export default template;
