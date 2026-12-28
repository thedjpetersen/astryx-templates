import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Unified Approvals Inbox',
  description:
    'One queue for everything a manager has to approve: time off, expenses, access, new roles and offers, grouped by when an answer is due. Each question is one sentence plus the evidence for its kind: a three-week team calendar that counts who is in each day, expense lines beside a drawn receipt (or a missing one), teammates who already have the access and what it opens, a budget bar with a workload chart, or a pay band with the current team on it. A approves, D asks for a reason and denies, J and K move, and U takes the last answer back; decided items keep their reasons and can be reopened. On phones the queue and the question are separate screens. Choose it for one mixed manager queue; choose it-access-requests for an IT admin table and expense-approval-queue for finance-only review.',
  category: 'Workforce Platform',
  componentsUsed: ['Avatar', 'Button', 'Heading', 'Icon', 'IconButton', 'Kbd', 'Layout', 'LayoutContent', 'LayoutFooter', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem', 'TextArea'],
} satisfies AstryxPageTemplate;

export default template;
