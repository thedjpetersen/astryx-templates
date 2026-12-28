import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Workspace Files Browser',
  description:
    'The files a small team and its assistant both write, for a bakery opening its second shop. A file tree, a viewer, and a history panel. Each kind of file opens as what it is: Markdown as a page, CSV as a table you can sort, SVG as a picture with zoom, a color list as swatches, code as code. Everything has a source view, and text files can be edited in place. Picking a version shows what that person or the assistant changed, line by line, and an older one can be brought back. Search looks inside files and shows the matching line. Uploading, by button or by dropping files anywhere, previews them at once, and a name that already exists becomes a new version. On narrow screens history moves into a Drawer; on phones the tree and the open file each take the whole screen. Choose it when the subject is the workspace’s files, not the conversation about them.',
  category: 'AI Chat - Workspace Files',
  componentsUsed: [
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'CodeBlock',
    'Drawer',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Markdown',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'TreeList',
  ],
} satisfies AstryxPageTemplate;

export default template;
