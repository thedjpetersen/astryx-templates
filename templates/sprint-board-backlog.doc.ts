import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sprint Board',
  description:
    "This sprint and what comes next, side by side. A capacity strip draws one block per story point beside the team's velocity; pointing at a backlog story shows the blocks it would take, in red past the limit. A ranked backlog marks where the next sprint would end at the average velocity, next to a four-column board. Stories drag between both, or move from a menu; points, owners and blocked state change in place, people filter the board and show overload, and finishing the sprint updates the velocity and returns open stories to the backlog. Choose over kanban-board when work is estimated and planned in sprints.",
  category: 'Planning - Sprint Board',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'MoreMenu',
    'TabList',
  ],
} satisfies AstryxPageTemplate;

export default template;
