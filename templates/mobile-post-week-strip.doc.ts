// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cadenza — Week Planner',
  description:
    "Phone-first content planner for one creator's week. Seven day columns run from morning to night, shaded by how many followers are online, with every post sitting at its time. Posts drag to another day or hour, or move from a sheet with a day picker and time slider. The board marks the best open slot, warns when posts are under an hour apart and offers to space them out. Choose for scheduling owned content against an audience curve; not for meetings or shared calendars.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon', 'Slider'],
} satisfies AstryxPageTemplate;

export default template;
