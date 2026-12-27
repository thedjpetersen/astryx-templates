import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Poll Composer & Results',
  description:
    "Polls inside a team channel with the composer beside them. Each result row is also its vote button, with animated bars, faces, a results or people view, reminders, and closing with a winner; a 1 to 5 poll shows as columns with an average. The composer reorders answers by dragging or arrow keys, splits a pasted list, picks an emoji per answer, and sets hidden votes, several answers, and closing time. A posted poll joins the channel and teammates' votes come in one by one. Choose over poll-survey-builder for one lightweight question rather than a survey with pages and branches; choose over messaging-shell when the poll itself is the deliverable.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'ToastViewport',
  ],
} satisfies AstryxBlockTemplate;

export default template;
