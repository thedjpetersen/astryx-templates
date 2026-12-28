import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Rail Maintenance Window Planner',
  description:
    'Overnight track-work planner built on a train graph: stations down, hours across, trains as strokes and jobs as windows, beside a drawing of both tracks with crossovers and a tunnel. Dragging a job in 15 minute steps shows which trains it blocks. Each blocked train can cross to the other track, wait, or be replaced by a bus, with the delay shown and the stroke redrawn. The plan can be sent once no train is blocked and no crew is double-booked.',
  category: 'Logistics - Rail Maintenance Window Planner',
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
