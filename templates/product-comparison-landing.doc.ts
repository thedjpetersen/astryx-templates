import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Comparison Landing',
  description:
    '"Switch from" page that sets a challenger ("Northbeam") against the older product ("Gridware"). The hero is a race: pick a question and both products answer it live, each in its own window with its own clock, so you wait for the slow one. Then twelve ruled rows side by side with checkboxes, where the score counts only what you tick and also filters the rows; a cost calculator with two Sliders that tells you to stay when staying is cheaper; a weekend timeline that zooms into the two and a half hours of work, with a terminal for each step; an honest "stay if" band; questions; and a validating trial form. Choose it over saas-landing-page when readers already use a competitor.',
  category: 'Marketing - Comparison Landing',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Collapsible',
    'DropdownMenu',
    'Icon',
    'Layout',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
