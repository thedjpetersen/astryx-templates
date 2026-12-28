import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Nonprofit Campaign Landing',
  description:
    'Campaign page for a river-restoration nonprofit ("Alder River Fund"). The hero is a map of one bend, seen from above: a Slider sets the gift and that many feet of bare bank turn green, while a joined desk shows trees, mud, and salmon for the amount, once or monthly. Then the same bank before and after eight years, a ledger that splits your gift and opens to receipts, an employer match lookup priced for your gift, downloadable papers, and a copyable tax number. Choose it over saas-landing-page when the page asks for a donation.',
  category: 'Marketing - Nonprofit Campaign Landing',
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
