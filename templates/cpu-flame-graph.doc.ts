import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Zoomable CPU Flame Graph',
  description:
    "CPU profile explorer over a fixed stack tree: an icicle flame graph whose frames stretch smoothly when you click to zoom, with a breadcrumb, a minimap of the zoomed region, arrow-key stack walking, and Escape to zoom out. Search dims everything that does not match and filters the function table with it; comparing with the last release recolors frames red for slower and blue for faster and ranks functions by change. The docked inspector splits a frame's own work from what it calls, lists callers and callees, and has a what-if slider that shrinks the function everywhere, re-lays the graph, and leaves the saved time as a hatched strip with the new time per checkout. On phones rows grow to 36px and the inspector moves under the graph. Choose over query-plan-profiler when the subject is CPU time by stack depth, not query plan operators; over test-runner-console when rows are stack frames, not test verdicts.",
  category: 'Explorables - Zoomable CPU Flame Graph',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
