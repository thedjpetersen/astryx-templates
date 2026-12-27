import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Inline Edit Form',
  description:
    'Workspace settings edited in place: label-left / value-right property rows where every value is a button (Enter saves, Esc cancels, Up and Down move between values), choices and switches that save on change, inline validation, an undo toast with Cmd/Ctrl+Z, and a recent-changes panel that logs each edit with its own undo.',
  category: 'Form - Inline Edits',
  componentsUsed: [
    'Avatar',
    'Badge',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'InputGroup',
    'Kbd',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'Selector',
    'Switch',
    'TextArea',
    'TextInput',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
