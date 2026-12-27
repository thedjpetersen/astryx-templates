import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Messaging Shell',
  description:
    'Team messaging shell with a workspace rail, a sidebar of channels and direct messages (plus Activity and Saved), a message stream and a thread panel. Messages group by sender and carry code, chart and file attachments, toggling reactions, pins and saves; the composers format, mention and keep a draft per conversation. Collapses to one pane at a time on phones. Choose it when conversation is the product.',
  category: 'Shell - Messaging',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'AvatarStatusDot',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'Tab',
    'TabList',
    'Text',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
