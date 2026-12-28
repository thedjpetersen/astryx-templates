import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pipeline DAG Run Visualizer',
  description:
    'Run console for one nightly data pipeline of eleven tasks. The start panel lists runs, each with its duration and a strip of task results; the center draws the selected run as a task graph (custom SVG edges, node buttons that lay themselves out to the measured width) over a timing chart that shows every attempt on one clock; the 380px end panel holds the selected task with attempts, log and its last runs. Retry from here queues the task and everything after it, then a small clock walks the graph so nodes, bars, log and run list move together; Mark as done, Run now and a Backfill dialog with a date range use the same clock. Below 1200px the task opens in a Drawer, below 900px the run list becomes a Selector. Choose over scheduled-jobs-manager when the object is one pipeline’s task graph rather than a flat job list, and over git-branch-graph when nodes carry live per-run state and retry actions.',
  category: 'Data - Pipeline DAG Run Visualizer',
  componentsUsed: [
    'Button',
    'DateInput',
    'Dialog',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
