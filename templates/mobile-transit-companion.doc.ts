// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wayline — Transit Companion',
  description:
    "MOBILE next-bus app for one stop, Wayline at Cedar Junction. The top is a street of four roads leading into the stop, with every bus drawn as far away as it is in minutes; the three minutes it takes to walk there are shaded, and a bus inside them is already gone. A late bus leaves a dashed outline where the timetable put it. Picking one says when to leave, where you'd get off and which seats are free, drawn from above. Riding turns the whole phone the colour of the line: a lit sign up front, the stops with the bus moving down them, closed stops marked, and a red Stop button that glows once pressed. A BottomSheet chooses the stop. Line colours hold in both modes. One 430px column at every width. Choose over route or map templates when the question is which bus can I still catch, and then when do I get off.",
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
