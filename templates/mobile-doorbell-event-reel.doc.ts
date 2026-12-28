// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Lintel — Doorbell Event Reel',
  description:
    "A day at the front door. A fixed camera view renders each event as an original SVG porch scene, with light set by the hour and the visitor's pose set by the frame, over an eight-frame scrubber that plays, drags and takes arrow keys. Under it are who it is, a 24-hour strip colored by known, stranger or motion, filters with live counts and a scrolling event list with matching thumbnails. Naming a stranger from the bottom sheet (suggestions or your own text) renames them in every clip, recolors the strip and moves the counts, with undo; clips can be kept. Choose it for media events tied to recurring identities; for photo batches use mobile-camera-roll-organizer.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Text',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
