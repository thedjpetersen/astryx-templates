import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Service Graph Blast-Radius Sandbox',
  description:
    "Outage sandbox over a 25-service dependency graph, with the apps people use at the top and data stores at the bottom. Clicking any service takes it down and replays the failure climbing the graph second by second, filling each service with the share of its requests that fail; the timeline below marks when each one was hit and can be dragged. Links carry the share of requests that need them, so partial failures add up instead of turning everything red. The docked panel tallies failing requests and checkouts, what each app's users notice, which fallbacks would save the most requests (switch one on and the model recomputes), and every service ranked by its blast radius. Several services can fail at once, hover isolates direct links, and the graph fits phone width with short names. Choose over data-catalog-lineage or dag-run-visualizer when the point is simulating failure propagation and what-if mitigation, not inspecting a static graph or run history.",
  category: 'Explorables - Service Graph Blast-Radius Sandbox',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
