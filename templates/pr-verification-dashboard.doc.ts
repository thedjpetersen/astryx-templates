import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'PR Verification Dashboard',
  description:
    'Is this agent’s pull request safe to merge, and if not, what is stopping it. A queue of open pull requests with check rings sits beside the evidence: a suite by machine check matrix whose failing cells open a log and can run again, a screenshot diff with slide, side by side and changed-area views, and coverage per file against main. A merge gate holds one lamp per rule, and the arm lifts when all four are lit. Choose over agent-events-dashboard when the story is per-PR verification and merge gating, not event delivery.',
  category: 'AI Chat - CI Verification',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
