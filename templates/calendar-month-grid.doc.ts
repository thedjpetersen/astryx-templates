import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Month Calendar',
  description:
    "Month calendar edited in place: a full-height day grid where multi-day events are single bars spanning their cells, timed events are dot rows, and lanes are measured from the row height so an 'N more' popover appears only when a day is full. Click a day for a quick-create popover that reads times out of the title, drag across days for a longer event, drag an event to move it, click it for a detail card with recolor and undoable delete. A 264px rail holds a mini month, color-coded calendar toggles with counts, and the chosen day's agenda; search filters the grid. On phones events become thin colored bars with the chosen day listed below and the rail in a drawer. Choose over a dashboard or table when the surface is a month-at-a-glance schedule of day cells and events rather than widgets or rows.",
  category: 'Calendar - Month Calendar',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'Selector',
    'TextInput',
    'ToastViewport',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
