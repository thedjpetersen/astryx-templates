// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Nimbra — Commute Weather Window',
  description:
    "Phone-first commute planner that answers one question: when to leave to stay dry. A ten-minute rain forecast scrolls under a bracket exactly as long as the trip, solid where you are outside and open where you are under a roof; whatever rain falls under the solid parts is what lands on you. The illustrated sky, the answer, each leg's wetness, what to bring and the reminder all follow from the departure time. One tap jumps to the best time that still gets there, and switching bus, bike or walk, or work and home, changes the trip. Choose for timing decisions against a forecast; not for live transit tracking or a general weather app.",
  category: 'Mobile',
  componentsUsed: ['Icon', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
