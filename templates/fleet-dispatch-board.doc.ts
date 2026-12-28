import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fleet Dispatch Board',
  description:
    'Matches loads to truck drivers without breaking the hours they may legally drive. Loads that need a truck, a drawn map of Texas highways with shields, drivers and routes, and a driver list where three rings show hours left to drive, on shift and this week. Picking a load sorts the drivers, nearest legal one first, previews what the trip would use, and says why the others cannot take it. Giving it away moves the clocks, draws the route, fills the day strip and adds to the money booked, with undo. Phones get a close-up map over one list. Choose over a kanban when the question is which driver can take this and by when.',
  category: 'Business - Fleet Dispatch Board',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
