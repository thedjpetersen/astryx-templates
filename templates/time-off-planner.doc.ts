import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Time-Off Planner',
  description:
    'Team time-off planner: three ring gauges for vacation, personal and sick balances (used, booked, waiting, left), and a five-week Gantt with one row per teammate, solid approved bars, hatched waiting bars, shaded weekends and company day, and an away-each-day row with a dashed limit line that turns the column red past three people. A review panel lists requests to approve or decline with the days and names that would break the limit; bars open a detail popover. Request time off from the button or by dragging across your own row: a drawer counts working days, previews the balance left, warns about overlaps per day and shows a draft bar on the timeline. The review panel stacks above the timeline below 1100px, and phones pan the Gantt with pinned names. Choose over form-page when the surface tracks balances and a team calendar around the form, and over kanban-board when rows are date-ranged requests with an approval state machine rather than freely movable work items.',
  category: 'Calendar - Time-Off Planner',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'DateInput',
    'Drawer',
    'DrawerHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'Switch',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
