import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Deck Theme Designer',
  description:
    'Deck theme designer: set colors, type, corners, and spacing once and watch six slides redraw together. A 332px panel of six palettes, four color wells, four type pairs, size and corner sliders, spacing, cover color, slide numbers, and logo drives one large slide with five around it; a readability row works out contrast from the real colors and can fix a pair that fails. Undo, a shuffle through fixed looks, and Apply to the deck. Choose over slide-editor-canvas when the change is for the whole deck rather than one slide; choose over slide-sorter when the look changes and the order does not.',
  category: 'Slides - Theme Designer',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
