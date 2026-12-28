import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Newsletter Landing',
  description:
    'Landing page for a one-person weekly newsletter ("Overshoot"). The masthead letters sit on a real spring curve that a Slider retunes and replays, beside a validating subscribe form. Below it the latest letter is readable in full, with two switches in the text you can press; an archive filtered by topic and full-text search opens any issue in that same reader; two plans with a monthly or yearly price; and the writer. Choose it over saas-landing-page when the product is a publication and the pitch is the writing itself.',
  category: 'Marketing - Newsletter Landing',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
