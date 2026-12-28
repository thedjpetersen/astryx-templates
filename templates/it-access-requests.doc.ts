import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Access Request Approvals',
  description:
    'IT admin’s queue for just-in-time access: a 380px request list flags the one thing to know about each ask, and the open request answers three questions in panels, how long access lasts (a slider from 1 hour to 90 days that shows the exact end time and hatches everything past the role’s limit), which checks passed, and what the role does and does not open. Going past the limit turns Approve into Send to security. A separation-of-duties clash is drawn as two overlapping circles and blocks approval until the older duty is paused. Approved access moves to an Active tab where it drains, can be extended by an hour, or ended early; every answer has undo and lands in History. Choose over expense-approval-queue when rows are time-boxed app and role grants judged against identity rules rather than expense reports with receipts; choose over table-bulk-actions when only requests that passed every check may be approved together.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
