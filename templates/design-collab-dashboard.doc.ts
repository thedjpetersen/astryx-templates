import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Design Collaboration Dashboard',
  description:
    'The home screen of a design tool called Framehouse, where files are pictures of their canvases and the people inside them are drawn on top. A 232px rail holds projects and shared libraries. The middle leads with the file people are working in now, with live named cursors and a Join button that adds yours, then every file as a drawn canvas in a grid or list with search, sorting, and stars. The end panel shows what the team has been doing, or the chosen file with its people, its branch to merge, and comments to resolve; below 1200px it opens in a Drawer. Merging a branch, resolving a comment, or taking a library update changes the counts and adds a line to the activity. Choose over file-browser-preview when the surface is a shared design workspace, not a code tree with previews; over office-shared-drive when the story is canvases, cursors, and branches, not document ownership and storage.',
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
