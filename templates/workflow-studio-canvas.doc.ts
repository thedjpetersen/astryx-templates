import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Workflow Studio (Automation Canvas)',
  description:
    'Node canvas for a new-hire workflow: a trigger, a yes/no split and app steps (email, GitHub, laptop, Salesforce, phone, Slack, lunch) joined by curved lines that route around steps on their own. Pan, zoom, drag, tidy, undo, and add wait, approval, task, meeting or account steps from a dock. Pick a person and run a test: a dot travels the graph, each step shows what it made, the side not taken fades, and the side panel lists the trace with timings. The inspector edits the chosen step, and Publish stays off until every step is complete. On phones the inspector is a bottom sheet. Choose it when the job is a multi-step workflow on a graph with branches and test runs; choose automation-rule-builder for one rule with a condition list.',
  category: 'Workforce Platform',
  componentsUsed: ['Avatar', 'BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem', 'Selector', 'Switch', 'TextArea', 'TextInput', 'Toast'],
} satisfies AstryxPageTemplate;

export default template;
