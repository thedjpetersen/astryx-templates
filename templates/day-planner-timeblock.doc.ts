import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Time-Block Day Planner',
  description:
    'One editable day: a task backlog, a 7 AM to 9 PM timeline of blocks that drag, resize, and snap to 15 minutes, and a panel with a running focus timer for the selected block. An energy curve beside the hours reshapes with an energy check-in and decides where demanding tasks land. Overlapping blocks share the width and offer a fix, every move can be undone, and wrapping up carries unfinished tasks to tomorrow. Choose over a week calendar when the surface is one day planned from a backlog.',
  category: 'Lifestyle - Time-Block Day Planner',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'CheckboxInput',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
