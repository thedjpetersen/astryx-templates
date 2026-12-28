import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Agency Portfolio Landing',
  description:
    'Home page for a small design studio ("Offcut") whose work is cut-paper pictures. The first screen is an index of five clients in large type; pointing at a name repaints the whole page in that client\'s colour and swaps the bespoke SVG picture. Below it: case tiles that play a three-frame reel on hover (picture, close crop, wordmark) with a filter by kind of work, a case dialog with previous and next, a price list that stacks paper as you choose and adds up cost and weeks, and a plain list of people. Choose it for a studio or portfolio where the pictures should be the page and not sit in cards.',
  category: 'Marketing - Agency Portfolio Landing',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
