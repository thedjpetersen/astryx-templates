// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Saltline: Photo Gesture Viewer',
  description:
    'MOBILE album of a weekend at Sea Ranch, twelve drawn photos laid edge to edge by day, and a dark viewer that a tapped photo grows into. In the viewer people swipe to turn, pinch or double tap to zoom at that spot, drag around a zoomed photo with a soft edge, pull down to close and tap to hide the controls; buttons, a filmstrip and the keyboard do the same things. Closing shrinks the photo back into its own place, even after turning to another one. Favorites filter the album and captions can be edited from a details sheet. One 430px column at every width. Choose over mobile-camera-roll-organizer when photos are looked at rather than sorted, and over swipe-triage-stack when a swipe turns the page instead of deciding something.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
