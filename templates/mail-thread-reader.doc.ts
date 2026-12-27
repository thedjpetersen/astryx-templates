import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Conversation Thread Reader',
  description:
    "Full-page reader for one email conversation. A 720px stack of messages shares one surface: older messages collapse to one-line rows, open ones show the sender, a details Popover with a MetadataList, the letter, a redlined contract clause with Changes, Before and After views, a pill that reveals quoted history, attachment tiles that open a document Dialog, and emoji reactions. A sticky timeline spine spaces its stops by the days of silence between messages, and a side panel tracks the agreed terms, files and people, each linked back to its message. Quick replies seed an inline composer with Reply, Reply all and Forward, and sending appends to the thread with Undo. Archive, snooze, labels, star and single-key shortcuts (which can be turned off) are all live. Choose over inbox when the whole surface is one conversation read closely; choose over messaging-shell when messages are discrete emails with quoted history and formal headers; choose over table-split-pane when there is no queue to select from.",
  category: 'Mail - Thread Reader',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MetadataList',
    'MetadataListItem',
    'MoreMenu',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
