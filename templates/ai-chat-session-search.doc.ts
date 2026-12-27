import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Chat History Search',
  description:
    'Search across every past AI chat, down to the exact message: a search bar with phrase and minus syntax, date, model and tag filters with live counts and a clickable weekly match timeline, results grouped by chat with highlighted snippets, and the open chat scrolled to the match with next and previous controls and a map of every match. Full keyboard control, applied-filter chips, recent chats when empty, and a no-results state that says what the filters hide. Phones get a filter sheet and a full-screen chat. Choose over command-palette-launcher for dedicated message search with filters rather than a general command runner.',
  category: 'AI Chat - Session Search',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
