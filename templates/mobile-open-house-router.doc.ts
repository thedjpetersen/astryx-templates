// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Open House Router',
  description:
    'MOBILE template. Sunday open house planner: a drawn town map with the drive as a route along its streets, over a list of six houses in order. Each house has a bar on a shared 11 to 3 clock with its open hours and your visit, so clashes are visible. Drag a stop, use arrow keys on its handle, change when you leave, or skip a house, and every arrival, pin and warning is worked out again, live while dragging. Find best order tries every order. Tapping a house opens its picture, facts, favorite button and a scorecard for kitchen, light, quiet and yard, and the Scores view ranks them. From 900px wide the map fills the left and the house floats over it. Choose over mobile-route-manifest when stops have closing times and the person picks the order, and over mobile-apartment-tour-scorecard when the route matters as much as the scores.',
  category: 'Real Estate & Moving',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
