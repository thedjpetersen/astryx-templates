import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Modal Overlay Form',
  description:
    'Create-project form in a centered Dialog (open by default, fullscreen on phones) over a studio projects table with search and status filters: a document-style composer with a mark picker, large title and brief, client / lead / status / target-date fields, and a milestone plan that rescales to the target date. Creating adds the row to the table; closing keeps the draft; the same dialog edits existing rows.',
  category: 'Form - Modal Overlay',
  componentsUsed: [
    'Avatar',
    'Button',
    'DateInput',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'MoreMenu',
    'Popover',
    'Selector',
    'Switch',
    'Table',
    'TextInput',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
