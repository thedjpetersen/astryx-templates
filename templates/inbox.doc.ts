import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Inbox',
  description:
    'Split-triage mail client in a three-column frame: folder rail with live unread counts, a dense 64px thread list with Needs reply and Unread splits, bulk selection and hover actions, and a reader with folded thread history, attachments, inline figures and a pinned reply box with suggested answers. Archive, snooze, star, label and reply all move real threads, with undo and J/K/E/R shortcuts. List/detail mail archetype, not a chat stream.',
  category: 'Tools - Inbox',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutPanel',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
