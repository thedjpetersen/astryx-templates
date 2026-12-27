import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Breakout Rooms Manager',
  description:
    'Host console for breakout rooms, drawn as a seating plan. Each room is a table with six seats: who sits there, who is speaking, free seats and the question the room is working on are visible at a glance, and a room can ask for help or be joined. People are dragged between tables and the 256px main room rail, or selected and seated with a button, which also works from the keyboard and on a phone; Seat all fills the emptiest tables and Shuffle deals everyone again. A 316px rail holds a countdown dial with minute steps and a call back at zero, and a composer that sends a message to every room or one, where it lands on the table top and stays in a log. Rooms can be added, renamed, emptied and removed; closing gives everyone 30 seconds and keeps the plan. Below 1200px the main room moves above the tables, below 860px the page becomes three tabs with the clock in the header. Choose over video-call-layout when the surface is the dedicated host console for placing people, timing and messaging across rooms rather than an in-call tile stage.',
  category: 'Office - Meeting Breakouts',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
