import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Week Agenda',
  description:
    'Week calendar with an hour-ruled time grid, sticky day names and all-day bars, cascading overlap columns, and a live now line with its time in the gutter. Events can be added by pressing or dragging on the grid, moved and resized by dragging, or nudged with arrow keys. The docked panel shows what is on now with time left, a to-plan list that finds the next free gap for each task and books it, and calendar toggles; choosing an event swaps it for an editable card with time steppers, overlap warning, join button, guest replies and notes. Day, weekday and week views; below 1100px the panel is a drawer, and phones get a week strip over a single-day grid with a bottom sheet. Choose over the month grid when the surface is an hour-by-hour week of positioned time blocks rather than month-at-a-glance day cells.',
  category: 'Calendar - Week Agenda',
  componentsUsed: [
    'Avatar',
    'BottomSheet',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextArea',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
