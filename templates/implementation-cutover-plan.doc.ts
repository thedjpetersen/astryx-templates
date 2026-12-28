import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Implementation Cutover Plan',
  description:
    'Go-live night for a food distributor moving to a new system: a live countdown to the last moment they can turn back, a chart where the time a rollback would take (stepped, growing with every finished task) meets the time left before the trucks load, and a runbook of twelve owned tasks drawn as bars on the same 10 PM to 6 AM axis. Finishing a task moves the clock, the forecast and the point of no return. A side panel holds the go / no-go gates (three read from the runbook, three answered by people) that unlock the switch-over, and a guarded rollback switch that turns the runbook into an undo list in reverse order. Choose it for a one-night migration or launch runbook where the rollback window is the main risk; choose release-train-overview for recurring software releases.',
  category: 'SaaS - Implementation Cutover Plan',
  componentsUsed: ['Button', 'Heading', 'Icon', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem'],
} satisfies AstryxPageTemplate;

export default template;
