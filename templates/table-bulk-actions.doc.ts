import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Table with Bulk Actions',
  description:
    'Support triage inbox: a 36px table with a selection column, Shift-click ranges, and a floating command bar with keyboard shortcuts for assign, status, priority, archive, and delete. Changes apply to every selected row and offer Undo; delete asks first.',
  category: 'Table - Bulk Actions',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'CheckboxInput',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Table',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
