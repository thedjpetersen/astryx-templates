// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Afterglow — Date Debrief Log',
  description:
    "A post-date journal where every date is a star and every person a constellation. A dusk-sky SVG map plots ease across and spark up, joins each person's dates with lines, and moves tonight's star as you drag the Spark and Ease sliders. The verdict is a moon phase, from new moon (Never) to full (Smitten), suggested from your answers and open to change; sign chips and a note finish the entry. Saving adds the star and updates People (mini skies, moons, a sheet of entries with remove) and Patterns (a moon-phase tally, three derived facts and the brightest night), with undo. Choose it for reflective scoring of past evenings; for planning one use mobile-date-night-builder.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Slider',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
