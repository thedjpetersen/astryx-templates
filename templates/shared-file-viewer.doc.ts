import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shared File Viewer',
  description:
    'One file from an agent’s workspace, opened from a link by someone who has never seen the workspace. Read, Source and Raw views, a link button that points at the lines you pick, an access pill that says who can open it, and a version rail where any version opens and shows what it changed. Choose over file-browser-preview when the story is a single shared file, not workspace browsing.',
  category: 'AI Chat - Sharing',
  componentsUsed: [
    'Button',
    'Drawer',
    'Icon',
    'IconButton',
    'Popover',
    'SegmentedControl',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
