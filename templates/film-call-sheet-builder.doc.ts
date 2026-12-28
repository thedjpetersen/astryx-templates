// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Film Call Sheet Builder',
  description:
    "Call sheet builder for the feature 'Northlight', shoot days 14 to 16 of July 2026. One scrolling sheet: a large crew call time with 15 minute steppers, parking and nearest hospital; a sun and weather strip (painted sky with sun path, rain, hourly temperatures) that shares its time axis with the day's scenes; a scene schedule in strip board colors with drag to reorder, length steppers, send to another day, and company moves and lunch placed automatically; cast pickup, makeup, on set and finish times worked out from the scenes; and safety and department notes with sign-off that travel with their scene. The side panel checks wrap against the hard out, lunch inside six hours, twelve hours of rest, daylight and rain on exteriors, and safety sign-off, then offers the single scene move that fixes the most. Sending previews what the first actor receives, and later edits go out as blue, pink or yellow revisions. Choose over theater-rehearsal-grid when the unit is a shoot day with derived call times and labor rules, not a week of rooms and actors.",
  category: 'Media - Film Production',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'MoreMenu',
    'SegmentedControl',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
