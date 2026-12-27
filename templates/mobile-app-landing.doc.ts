import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Mobile App Landing',
  description:
    'Landing page for a habit app ("Stride") with a working phone in the hero. Tick a habit in it and more footprints appear on the path that crosses the page behind it; its Today, Month, and Together tabs all work. Below it: a four-week grid where you take days away to see how rest days protect a streak, a habit builder that writes a sentence and puts the result in the same phone, three reader quotes, and a get-the-app form for iPhone or Android. Choose it when the product is a phone app and visitors should be able to use it before they install it.',
  category: 'Marketing - Mobile App Landing',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
