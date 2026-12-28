import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Theme Token Studio',
  description:
    'Change a design system\'s tokens and watch one real shop page repaint in light and dark at the same time. A 328px panel holds five starting looks and eight color tokens; each opens to hue and strength plus a separate lightness for light and for dark, on sliders whose tracks show every color they could give, with type, corners, space, and shadow below. Clicking anything on the page picks the token that paints it. Under the pages, six text and background pairs show their real contrast in both schemes, and one that is too faint can be fixed in one press. A 320px panel writes every token as CSS light-dark() or JSON, marks what changed with its old value, and can put each one back. Undo and copy. Choose over deck-theme-designer when the output is tokens for an interface that must work in both schemes, not a slide style.',
  category: 'Creative - Theme Token Studio',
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
  ],
} satisfies AstryxPageTemplate;

export default template;
