// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Milemark — Hours & Mileage Log',
  description:
    'MOBILE log for a contractor paid by the hour and the mile, fixed at 3:45 PM on Thursday, July 2. The day is drawn as a road from top to bottom at a constant length per minute: work is a yellow block, driving is open road, and the van is parked at the end. Drag the van or step it by 15 minutes to change when work stopped, and the pay for the job, the day and the week follow. A rolling odometer logs the drive home, then the dock offers to send the week. Seven days sit across the top as bars. One 430px column at every width. Choose over a timesheet table when one person logs one day at a time in a vehicle.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
