// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Systa: Blood Pressure Trend Log',
  description:
    'MOBILE blood pressure log fixed on Saturday, July 4. A month of readings hangs over the American Heart Association zones as bars from diastolic to systolic, with a seven day line and the day a medicine started; sliding a finger across it reads any day. Below, the average before and after the medicine, then every reading. Adding one is a map, not a form: the zones are drawn with one number on each axis and you drag a dot, so the category is clear while you enter it, with steppers for exact numbers. High readings ask for a second one and very high ones say when to call 911. One 430px column at every width. Choose over mobile-meal-quickadd-log when a number has thresholds that matter, and over mobile-baby-care-log when values matter more than timing.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
