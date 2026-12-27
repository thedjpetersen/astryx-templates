import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Field Service Dispatch Radar',
  description:
    'Dispatcher console for five vans over one afternoon: jobs to place on the left, an SVG territory map with street-following routes, and a time lane per technician from 1 to 7 PM. Selecting a job makes every lane answer with an arrival time, who it would make late, or the licence that is missing, and previews the best route on the lane and the map. Assign by button or by dragging a job onto a lane; jobs can move between lanes, come off a route, or be undone, and all arrival times are worked out again.',
  category: 'Operations - Field Service Dispatch Radar',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
