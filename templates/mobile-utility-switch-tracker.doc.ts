// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Switchstead — Utility Switch Tracker',
  description:
    "MOBILE tracker for moving a small shop to cheaper utilities, Switchstead. The top is a bakery with five pipes under it for electricity, gas, internet, waste and phone, each as thick as it is expensive: grey on the old supplier, a gold dashed flow while switching, solid gold once live. Below, the yearly saving still on the table and each bill as now against next. A BottomSheet compares suppliers on the shop's own use, takes exit fees off before calling anything a saving, and says whether to leave now or wait for the contract to end. After choosing, the same sheet tracks four dated milestones: signed up, final reading, switched, first bill checked. The ground stays plum in both modes. One 430px column at every width. Choose over budgeting templates when the job is comparing, committing to and following through a change of supplier.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
  ],
} satisfies AstryxPageTemplate;

export default template;
