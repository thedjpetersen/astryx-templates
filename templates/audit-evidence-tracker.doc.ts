import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Audit Evidence Tracker',
  description:
    'SOC 2 Type II evidence matrix for an auditor: 14 controls by six sampled months, with completion rings per control and per area. Choosing a cell opens the sample in a docked panel (a drawer below 1180px) with the uploaded table, the rule it is checked against, and accept, send back with a reason, or remind the owner. Accepting moves to the next sample waiting, fills the rings, and re-aims the finish date on the pace chart; a finished control can be signed off, and the last change can be undone.',
  category: 'Finance - Audit Evidence Tracker',
  componentsUsed: [
    'Layout',
    'LayoutHeader',
    'LayoutContent',
    'LayoutPanel',
    'Avatar',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
