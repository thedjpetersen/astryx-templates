import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Recipe Cook Mode',
  description:
    'Cook-along view of one recipe: ingredients that check off and rescale from 1 to 12 servings with kitchen fractions, in cups or grams; one step at a time in large serif type with its amounts kept live; a drawn bowl that fills in as steps finish; and a black-glass stove where each of four burners is its own countdown to pause, extend, or turn off. Large view hides the ingredients and grows the step for reading across a kitchen, and arrow keys move between steps. Choose over a form wizard when the steps are something a person performs with timers running.',
  category: 'Lifestyle - Recipe Cook Mode',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Drawer',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
  ],
} satisfies AstryxPageTemplate;

export default template;
