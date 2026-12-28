import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Feedback Triage Board',
  description:
    'A workbench for reading what people disliked about an agent\'s answers and turning each one into a test, for a product called Heed. Three panes: two weeks of thumbs with the reasons people gave, the queue, and the selected answer with the disputed phrase marked. A replay shows how the agent got there, step by step on a timeline sized by time spent; flag the step where it went wrong. Beside it, the test: what a good answer does, who decides, which suite, and five fresh tries that show how often it fails today. Adding a test or setting feedback aside moves on to the next one; J and K walk the queue. Below 1280px the reasons become filter chips, and below 900px an answer opens in a Drawer. Choose over agent-events-dashboard when the input is human feedback, not telemetry.',
  category: 'AI Chat - Feedback Triage',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
