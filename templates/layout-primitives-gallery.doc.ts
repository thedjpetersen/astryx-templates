import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Layout Primitives Gallery',
  description:
    'Layout inspector for Stack, Grid, Card, Section and Divider. Six small screens (card, message, list, grid, dividers, page) are drawn from a plain tree of parts, with padding painted green and gaps painted pink and labeled in pixels. Pick a part in the outline or on the page to see its box model and change its padding, gap, alignment, wrap, minimum column width or variant; the page, outline and JSX all follow. A drag handle makes the page wider or narrower so wrapping and column counts can be seen for real. Choose over dashboard-widget-grid when the deliverable is the structural primitives themselves.',
  category: 'UI Kit - Layout Primitives Gallery',
  componentsUsed: [
    'Avatar',
    'Badge',
    'Button',
    'Card',
    'CodeBlock',
    'Divider',
    'Grid',
    'Heading',
    'HStack',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Section',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'StackItem',
    'Switch',
    'Text',
    'TextInput',
    'VStack',
  ],
} satisfies AstryxPageTemplate;

export default template;
