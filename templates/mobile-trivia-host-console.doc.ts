// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Podium — Trivia Host Console',
  description:
    "MOBILE console for running a pub quiz with one thumb, Podium. The question sits on a dark green board large enough to read aloud, over four answers. Teams' beer mats land on the answer they picked when it's locked, and giving the answer lights the right one, pours two points into each winning team's pint and reorders the pints along a shelf. The one button at the bottom is always the next step: show, lock, give, next, read out the round. Any step can be taken back. Tapping a pint changes a score; a gavel opens the disputes, which pay out or don't. Between rounds the top three stand on a podium. Works in light and dark. One 430px column at every width. Choose over scoreboard templates when someone is hosting live and the order of steps matters.",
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
