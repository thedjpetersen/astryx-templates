// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Kinloop — Family Day Lanes',
  description:
    "MOBILE family day for Kinloop, fixed at Friday, June 12, 1:15 PM. Four faces head four time lanes from 7 AM to 9 PM; shared plans stretch across neighboring lanes, and each drive is drawn in the driver's lane and the child's lane with a line between them. When the driver is already busy the drive turns red in both, the day is marked in the week strip, and the dock says who can't do what and until when. Find a driver lists who is free, who is busy and with what; choosing someone, or moving any plan by 15 minutes, works out every clash again. Add a plan for any mix of people. One 430px column at every width. Choose over mobile-exam-countdown-planner when the day is several people's time side by side, and over desktop calendars when handoffs between people matter more than appointments.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
