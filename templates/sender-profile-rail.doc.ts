import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sender Profile Rail',
  description:
    "Contextual sender-intelligence rail beside one open thread: a 700px reading column (subject, a chip per person with a HoverCard, folded earlier messages, the latest message, drawn file previews, reply box) and a 368px end LayoutPanel about whoever is selected in the thread: identity with an outside-the-company tag, what is waiting on you, local time and writing hours, a mirrored 12-month mail chart (theirs above, yours below) with typical reply times, and Timeline / Files / Threads tabs. Private notes stay pinned at the foot of the rail. Clicking any person swaps the whole rail; sending a reply updates the thread, the timeline, this month's bar and the waiting line, and can be undone; saving a file marks it in both places. Below 1080px the rail opens as a Drawer from any name. Choose over profile-page when sender context is a RAIL anchored to an open message, not a standalone destination; choose over inbox when there is no folder or message-list chrome; choose over messaging-shell because this is asynchronous mail with sender research, not a live chat stream; choose over table-split-pane because the panel profiles a person, not a record.",
  category: 'Mail - Sender Profile',
  componentsUsed: [
    'Button',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'HoverCard',
    'Icon',
    'IconButton',
    'Layout',
    'TabList',
    'TextArea',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
