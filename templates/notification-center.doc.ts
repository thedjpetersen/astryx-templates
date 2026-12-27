import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Notification Center',
  description:
    'App chrome with a notification tray and a corner toast stack over a list of automation runs. The bell opens a Popover that can be pinned open beside the page, with All, Unread and Snoozed filters, inline approve and stop choices, and mark-read, snooze and clear actions; loading and empty states are built in. Toasts stack in the corner, fan out on hover, and file into the tray as unread when dismissed. Choose it over inbox when notifications are a lightweight tray rather than a triage mailbox, and over messaging-shell when there is no conversation pane.',
  category: 'Shell - Notifications',
  componentsUsed: [
    'AppShell',
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'HStack',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Skeleton',
    'Switch',
    'Text',
    'TopNav',
    'TopNavHeading',
    'TopNavItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
