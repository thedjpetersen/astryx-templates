import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Landscaping, Garden & Lawn Care',
  description:
    'Website for a garden and lawn crew ("Good Dirt") whose drawn front yard changes with the season: pick spring, summer, fall or winter and the tree, beds, lawn and jobs list all change. Includes a yard-size and visit-frequency quote where the grass gets longer the less often you book, a before and after garden that grows from bare yard to third summer, stone and timber projects you can add to a list, and a walkthrough scheduler with confirmation. Choose it for landscapers, lawn services, garden designers, tree care and nurseries.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'Slider', 'Switch', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
