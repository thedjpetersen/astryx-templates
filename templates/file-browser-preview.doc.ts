import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'File Browser with Preview',
  description:
    'Repository file browser: keyboard-navigable 272px file tree with fuzzy search, open-file tabs, and one file pane with Code (line selection and a blame column), Rendered (Markdown, settings, table or image) and History (line diffs with restore) views, plus a rail with version history, authorship share and an in-file outline, all computed from the file\'s versions. Phones show the tree and the file one at a time. Choose over table-split-pane when the content is files rather than records.',
  category: 'Tools - File Browser',
  componentsUsed: [
    'Avatar',
    'Breadcrumbs',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'Markdown',
    'SegmentedControl',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
