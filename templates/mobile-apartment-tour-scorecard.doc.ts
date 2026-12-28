// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tourmark: Apartment Tour Scorecard',
  description:
    'MOBILE scorecard for walking through apartments with one hand. The unit is its floor plan: tap a room on it, rate it one to five, tick what you noticed, and the room fills in darker the better it is. Daylight and quiet are rated beside the plan. Compare weighs six ratings by how much each matters to you, so moving a slider reorders four homes and changes the headline while you watch, and a dealbreaker takes a home out of the running without losing its notes. Four different plans, rents and sizes. One 430px column at every width. Choose over mobile-application-pipeline when candidates are scored against each other, and over mobile-subscription-audit when the ranking comes from your own weights.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'Slider',
    'Switch',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
