// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Emberline — Thermostat Schedule',
  description:
    'MOBILE weekly heating schedule as rings. Each day is a 24-hour ring, midnight at the top, with every part of the day an arc in the color of its temperature. Drag a knob to move the time a part starts and its neighbor gives up the minutes; slide or step the temperature and heating time and cost follow. Seven small rings pick the day, and one button copies a day to every weekday or the weekend, with undo. The house switch turns the whole thing gray. One 430px column at every width. Choose it for a repeating day split into parts, not for a live timer.',
  category: 'Mobile',
  componentsUsed: ['Button', 'Heading', 'Icon', 'Switch'],
} satisfies AstryxPageTemplate;

export default template;
