import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slide Outline Editor',
  description:
    'Slide outline editor: write a deck as a list and watch it lay itself out. The left half is an outline of slide titles, points, and details that you type straight into, with Enter, Tab, Shift Tab, and Alt arrows, a bar of the same moves, and drag handles for lines and whole slides; the right half draws every slide live, outlines the part you are writing, and picks a cover, statement, big numbers, columns, or list from what you wrote, which a menu can override. Choose over slide-editor-canvas when the words come first; choose over slide-sorter when reordering lines as well as slides.',
  category: 'Slides - Outline Editor',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
