import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Company About Page Example',
  description:
    'About page for a small manufacturer ("Larder", a home battery maker) whose history is the building it lives in: a cutaway of an old bakery where a year slider takes the boards off one room at a time, and pressing a room says what goes on inside. Below it: nine public promises marked kept, late, or broken, a strip of six drawn portraits that widen with a bio, an ownership bar you can compare across three years, and a visit form that draws you at the front door. Choose it when the page has to tell a company story with candor rather than sell a product.',
  category: 'Marketing - Company About Page Example',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
