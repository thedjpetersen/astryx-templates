// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Emberly — Date Night Builder',
  description:
    "An evening drawn to scale. Three illustrated venue tickets sit on a dusk-to-night rail where height is time, with the walk between them written in the gap and a three-color budget bar above. Loose stops drag in 15-minute steps (or move with arrow keys and the sheet's stepper); moving the nightcap before 10 PM triggers happy-hour pricing, and moving it too close to dinner outlines the ticket, says how many minutes late you would be and holds the send button. Tapping a ticket opens a bottom sheet to nudge the time or swap venues, with price differences and working filters. Any change means asking Sam again. Six original SVG interiors. Choose it for a multi-stop timeline with travel gaps and a budget; for one live event use mobile-concert-companion.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
