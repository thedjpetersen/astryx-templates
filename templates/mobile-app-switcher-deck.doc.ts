// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'App Switcher Deck',
  description:
    'MOBILE app switcher for a phone called Slate: six running apps as a deep, overlapping deck of real screens (balance, map, chat, recipe, calendar, weather) over a drawn wallpaper. Drag sideways to move through the deck, drag a card up to close it, tap to open it full screen, and pull up on the home bar to come back. Closing can be undone in place, and with everything closed the home screen shows six icons that open apps again. Arrow keys, Delete, a wheel and plain buttons do the same things. The stage is one 430px phone at every width. Choose over swipe-triage-stack when cards are places to return to rather than decisions, and over mobile-chrome-gallery when the deck is the product.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading'],
} satisfies AstryxPageTemplate;

export default template;
