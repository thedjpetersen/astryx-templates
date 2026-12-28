// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Rampline — First 90 Days',
  description:
    'MOBILE onboarding plan for Rampline, fixed at day 34 of 90. The plan is drawn as a hill with a peg for each of 18 tasks and a pin for today; the three stretches (Learn, Contribute, Lead) below it switch the task list and light their part of the slope. Tasks left over from the last stretch are listed first in the current one. Finishing a task fills its peg, can log time with the person it involved, and can suggest a win. People shows each relationship as a line of talks held, missed and due; Wins keeps the suggestions you accept plus your own for the 90-day review. Tasks can be moved to the next stretch, and changes can be undone. One 430px column at every width. Choose over mobile-exam-countdown-planner when the plan runs for months and includes people, not just hours.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
