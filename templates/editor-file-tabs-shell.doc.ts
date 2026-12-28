import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Editor Shell',
  description:
    'Code editor you can type in: file tree with git letters and search in files, tabs with unsaved dots, path with the symbol under the cursor, colored code with indent guides, change bars and a clickable minimap, and a problems list. Problems are computed from the text as you type, jump to their line and can be fixed in place; a command bar opens files, symbols and actions. Below 900px the tree moves to a Drawer. Choose over diff viewers and file browsers when people edit the files.',
  category: 'Coding - Editor Shell',
  componentsUsed: [
    'Button',
    'CommandPalette',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
