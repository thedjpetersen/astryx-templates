// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Switchback — Trail Conditions Scout',
  description:
    "MOBILE trail conditions on the mountain itself. The trail climbs a drawn peak, colored by what is underfoot: dry, mud, snow, ice. Drag the flag to where you will turn back and the headline, the hours, the climb, the pack and the hikers' reports all follow; past the flag the trail fades to dots. The button moves the flag below the ice, or saves the plan with the time you will be back. Gear tiles tick off as you pack. One 430px column at every width. Choose it for deciding how far to go, not for replaying a finished hike.",
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
