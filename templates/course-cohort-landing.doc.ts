import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cohort Course Landing',
  description:
    'Landing page for a six-week live course ("Load-Bearing", about systems that stay up) taught as a bridge you can load: each week adds one real piece, a slider sends more trucks across until the deck breaks, and in week six you cut the main cable and it holds. Below it: a week drawn on a 24-hour clock that shifts to your city, a chart of what past students could hold before and after with their words, the teacher, forty hard hats that show the places left, an honest price switch (once, in three, alone), and a form that hands you a hat. Choose it over saas-landing-page when the page sells a dated, seat-limited cohort rather than a product.',
  category: 'Marketing - Cohort Course Landing',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
