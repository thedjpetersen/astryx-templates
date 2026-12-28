import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Distributed Trace Waterfall',
  description:
    'One slow checkout request followed across five services, for a tracing product called Spanline. The headline says what happened in words ("This checkout took 842 ms"), beside a histogram that marks this request against the last hour. A stacked bar shows how the wait splits between services; its pieces come from the critical path, so they add up to the total. Below it, the span waterfall: a collapsible tree under a time ruler, solid bars for time the customer waited on and pale bars for work that ran alongside, a failed card authorization in red with its retry beneath. Drag across the overview to zoom, search spans, or keep only what held the request up; arrow keys walk the tree. Choosing a span opens its timing, error, attributes, parent, and children in an end panel, or in a Drawer below 1120px. Choose over cpu-flame-graph when the subject is one request crossing services on a wall clock, not CPU time by stack depth in one process; over query-plan-profiler when rows are calls in a live trace, not steps of a query plan.',
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
