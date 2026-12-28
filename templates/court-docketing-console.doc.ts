// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Court Docketing Console',
  description:
    "A court clerk's day across four courtrooms: an hour-by-room calendar with a line at the present time, hearing blocks that say In session, Ready, Waiting on something or how they ended, and a case panel with check-in for each party and a filings checklist the clerk stamps. Readiness is worked out from the case, so the last stamp turns the block green and enables Call this case. Moving a hearing asks for a reason, offers real gaps in the same judge's week, needs the judge's agreement after two moves, and lands the block on the new day. Under 1240px the case opens as a drawer; phones show one courtroom as a list. Choose over matter-workspace when the user is the court, not a law firm; choose over calendar-week-agenda when time is booked against rooms and judges, not one person.",
  category: 'Public Sector / Courts',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
