import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Port Berth Planner',
  description:
    'Three-day berth plan for a container quay, drawn as meters of quay across and hours down. Ships drag or move by arrow key beside a tide curve, striped hours too shallow for the chosen ship, and a strip of cranes in use. Each move rechecks overlap, water at low tide, tide windows and crane count. The ship panel shows it floating over the seabed, lists problems in sentences, changes cranes and arrival, and can find a clear slot for it or for a ship still at anchor.',
  category: 'Logistics - Port Berth Planner',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
