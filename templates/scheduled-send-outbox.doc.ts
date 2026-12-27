import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Scheduled & Snoozed Mail',
  description:
    "Outbox ordered by when mail moves. A message in its 30-second undo window counts down in a ring at the top. A seven-day strip draws each day from dawn to dusk with one mark per message, and filters the agenda below it. Agenda rows group by day and lead with the send time and countdown, then show when the message arrives for the reader; sends that would land at night or on a weekend are flagged with a one-click better time. Each row can send now, move (presets with the reader's local time, or a Calendar and TimeInput), cancel to drafts, or open a preview, with Undo in a Toast. Tabs cover Scheduled, Snoozed and Drafts. Choose over inbox when the axis is when mail moves, not triaging received mail; choose over messaging-shell when items are asynchronous scheduled mail; choose over table-split-pane when rows are self-contained and rescheduled in place.",
  category: 'Mail - Scheduled Send',
  componentsUsed: [
    'Avatar',
    'Button',
    'Calendar',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TimeInput',
    'Toast',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
