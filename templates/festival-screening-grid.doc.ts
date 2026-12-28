// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Festival Screening Grid',
  description:
    'Film festival timetable that tells you whether you can get to everything you starred. Five screens run down the side and the day runs across from 11 to midnight; every showing is a block as wide as the film is long. Starred films take their poster\'s color, the rest stay a pale tint, and a dotted route joins the starred ones in order. A clash (two films overlap, or the walk is longer than the gap) turns red with the minutes on it, and the plan under the grid offers another showing that does fit. A town map draws the same walk between the five screens; a 336px panel shows the chosen film with its drawn poster and every showing. Four days, copy my plan, and on phones a list by time with plan and map as views. Choose over conference-schedule templates when rooms are far apart and travel time matters; choose over calendar templates when the same item repeats at several times and places.',
  category: 'Creative - Film Festival Programming',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Drawer',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
