// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Splitshift — Tip Pool Split',
  description:
    "MOBILE closing-time tip split for a restaurant or cafe. Tonight's cash and card tips go in; a guest check shows what each person gets, worked out from hours times role points and exact to the cent. Tap a person to change their quarter hours or role, change what each role is worth, add someone from the bench, or recount the drawer bill by bill. Paying out is a page of envelopes with the real bills in each one: whole dollars in cash now, the rest on payday, and a warning when the drawer needs change first. Hand them over one at a time until the night is closed. One 430px column at every width. Choose it for dividing one pot fairly among people, not for collecting money toward a goal.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
