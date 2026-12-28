import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slide Editor Canvas',
  description:
    'Slide editor: move, size, and restyle what is on a slide by hand. A rail of live slides with add, duplicate, reorder, and delete; a stage where text, boxes, circles, and pictures drag and resize with eight handles and snap to each other and to the slide with guide lines; an add bar under it; and a 284px panel for position, alignment, text, color, corners, opacity, and stacking, with a list of everything on the slide. Double-click to write in place, arrow keys to nudge, full undo and redo, and a full-screen Present. Choose over deck-theme-designer when editing one slide; choose over slide-outline-editor when placing things matters more than writing them.',
  category: 'Slides - Editor Canvas',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
