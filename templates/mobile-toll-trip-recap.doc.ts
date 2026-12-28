// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Gantry — June Trips Toll Recap',
  description:
    'MOBILE monthly toll bill you can check against the road. A drawn map shows the picked trip with its prices and your car; a strip of dates picks the trip; its tolls hang below as green highway signs in driving order, with the minutes between them, so a double charge shows itself: same plaza, forty seconds apart. Tapping a sign opens the lane camera pictures, two side by side for a double charge. Taking one off turns the sign construction orange and drops it from the trip, the month and the amount to pay. One 430px column at every width. Choose it for checking and disputing a statement, not for a live trip.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
