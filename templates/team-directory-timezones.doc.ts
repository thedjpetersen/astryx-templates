import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Team Directory & Working Hours',
  description:
    "Team directory for people in seven cities. A world map with a computed night shadow sits over one lane per person on a shared 24 hour axis, ordered west to east so working hours form a staircase. Dragging the time line moves the night, city times, analog clocks and lanes together. Picking people shades the hours they share and ranks the best times to meet by who is working, free, or asleep; a time can be held on everyone's lane. Filters cover city, search by skill, who is working, and who shares your day. Choose over org-chart-explorer to find who is working when, not who reports to whom; choose over team-scheduler when time zones are the problem rather than room and event details.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'BottomSheet',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
