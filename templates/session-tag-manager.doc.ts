import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Session Tag Manager',
  description:
    'The drawer of labels behind a chat assistant’s history. A rack of paper tags with live count bars sits beside the open tag: rename it in place, pick one of ten colors, merge it into another, and write the rule that files new sessions under it, with a preview of what fits but is not tagged yet. Every change can be undone. Choose over ai-chat-session-sidebar when the story is managing the tags and their rules, not moving between sessions.',
  category: 'AI Chat - Session Organization',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'Dialog',
    'EmptyState',
    'Icon',
    'IconButton',
    'Popover',
    'Selector',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
