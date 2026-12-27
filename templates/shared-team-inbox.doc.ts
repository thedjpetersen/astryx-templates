import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shared Team Inbox',
  description:
    "Support mailbox worked by a team. The queue is sorted by reply deadline and each row carries an SLA ring that drains toward the deadline, who else is viewing, and the assignee; it filters by All, Mine or Unassigned, by search, and by teammate through a workload strip. The conversation mixes customer mail, team replies, amber team-only notes with @mentions, and assignment events under a reply-due meter. A collision strip shows a teammate's reply as they write it, with Leave it and Take over; sending anyway asks for confirmation. The composer switches between Reply and Note, inserts saved replies, and can send and close with Undo. A case panel holds assignee, status, customer facts, tags, followers and activity. Choose over table-split-pane when assignment, presence, internal notes and deadlines are the point; choose over inbox when a team shares one queue; choose over messaging-shell when the traffic is customer mail with deadlines, not live channel chat.",
  category: 'Mail - Shared Team Inbox',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'Drawer',
    'DrawerHeader',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
