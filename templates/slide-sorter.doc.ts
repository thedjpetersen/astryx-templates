import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slide Sorter',
  description:
    'Slide sorter: a whole deck on a light table, to be put in order. Sections you can rename, fold, add, and delete, each a grid of slides that drag alone or together with a line for where they land; click, shift-click, or draw a box to select; skip slides without deleting them; a size slider; a bar showing the talk by length; a floating bar for the selection with Earlier, Later, Skip, Duplicate, and Delete; undo; and Present, which walks past skipped slides. Choose over slide-outline-editor when restructuring by eye; choose over slide-editor-canvas when the whole deck is the surface.',
  category: 'Slides - Slide Sorter',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
