// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Degree Audit Workbench',
  description:
    "Advisor's view of one biology student: five requirement rings (finished, planned, open), a planner with a tray of unplaced courses and four terms, and a seven-line graduation check. Drag a course or click it and click a term; while it is in hand every term answers whether it can go there (not taught then, needs another course first, too many credits). Extra credits spill into electives, a switch re-reads the plan under another year's rules, and the plan can go to the advisor only when every check passes. Choose over sprint-board-backlog when cards must satisfy rules, not capacity alone; choose over festival-screening-grid when the slots are terms, not times and rooms.",
  category: 'Education / Registrar',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
