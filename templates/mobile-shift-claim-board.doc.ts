// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fillin — Shift Claim Board',
  description:
    'A weekend of paid shifts laid out as a day you can see all at once. Each shift is a block as tall as it is long, starting at its real hour, with what it pays set large; the ones you hold are solid, open ones are tinted, and any that would collide with yours are hatched out. Day tabs carry what you have earned so far. Tap a block for the details and press and hold to claim it: it turns solid, the weekend total climbs, and newly blocked shifts hatch over in the same moment, with undo. Choose it for claiming time slots that can clash, not for a job feed or a single timer.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
