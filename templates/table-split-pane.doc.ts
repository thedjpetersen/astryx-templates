import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Split Pane List/Detail',
  description:
    'Support queue as a mail-client split: a resizable ticket list ordered by reply deadline, the open conversation with internal notes and a pinned reply composer, and a customer rail. Status, assignee, and priority edits update the queue and log to the thread.',
  category: 'Table - Split Pane',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'Resizable',
    'SegmentedControl',
    'Selector',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
