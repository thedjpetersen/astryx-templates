// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Ham Contest Logger',
  description:
    'Amateur radio contest logger for one operator during a worldwide contest, frozen at 14:32 UTC. The hero is a large callsign field beside a great circle map drawn outward from the station, so a straight line is the way to point the antenna: type a callsign and its first letters give the country, zone, distance, heading and what it would add to the score, or a red note that it was already worked. Real coastlines, a day and night shade, 40 zone markers, a six band by 40 zone sheet, a list of stations on the air now, contacts per ten minutes and the log. Pressing Enter updates every one of them, with undo. Phones stack to one column with all 40 zones still visible. Choose over crypto-exchange-trade when speed typing feeds a log rather than orders, and over kpi-dashboard when each number must move as a result of data entry.',
  category: 'Hobby - Ham Radio Logging',
  componentsUsed: ['Button', 'Heading', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
