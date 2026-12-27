import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Activation Funnel Analytics',
  description:
    'Product-activation analytics built around one funnel from sign-up to power user: proportional bars joined by drop-off connectors, a hatched comparison segment with a marker, per-step rates and point deltas, and an eye button that hides a step and re-derives every rate. Picking a step anywhere drives an inspector (conversion by role, where the lost users went, one idea to try). Below sit a weekly cohort heatmap (percent or users) and a log-scale chart of the time between steps. Period, segment, and comparison controls recompute the whole page. Choose over kpi-dashboard or dashboard-executive-summary when the story is sequential conversion and cohort retention, not point-in-time KPIs.',
  category: 'Dashboard - Activation Funnel',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
