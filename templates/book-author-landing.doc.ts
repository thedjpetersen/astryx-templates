import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Book Launch Landing',
  description:
    'Launch page for a single book ("A Millimetre a Year", about lichen and time). The hero is a 3D slate-bound book whose cover grows real-looking SVG lichen as you drag a slider in years, and opens when pressed. Below it: a two-page reader with turning leaves and chapter jumps, a tool that dates a patch of lichen from its species and width beside a coin for scale, the author with talks you can save a seat at, and an edition picker that feeds an order dialog. Serif display type on one strong colour. Choose it when one published object, such as a book, a record, or a report, deserves the whole page.',
  category: 'Marketing - Book Launch Landing',
  componentsUsed: [
    'Button',
    'Dialog',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Layout',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
