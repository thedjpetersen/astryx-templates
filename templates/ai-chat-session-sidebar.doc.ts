import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Session Sidebar Shell',
  description:
    'AI chat shell for people who run many chats at once, built around a dense 320px sidebar: status marks that differ by shape (waiting, running, failed, unread), a second line that says what a waiting chat needs, unread badges, pinned and folder groups with collapsed roll-ups, search and status filters, rename in place, drag to folder, archive with undo, and a 60px rail. The chat pane answers approvals and offers the next chat that is waiting. Phones show the list, then the chat. Choose over ai-chat-tool-stream when the story is organizing sessions, not how one agent run executed.',
  category: 'AI Chat - Session Sidebar',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'MoreMenu',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
