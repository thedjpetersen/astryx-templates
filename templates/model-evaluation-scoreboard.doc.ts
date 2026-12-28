import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Model Evaluation Scoreboard',
  description:
    'Say what matters and see which AI model to use for a job. A 300px panel sets how much each of six tests counts, with three ready mixes and a limit on price and wait. The middle plots nine models by price against their weighted score, with a stepped line through the ones nobody beats for the money, above a ranking that reorders as the weights move and shows every test score as a dot sized by its weight. A 348px panel puts two models head to head: scores, one plain sentence on the trade, a bar for each test leaning to the winner, and their real answers to the same question with the judge\'s note. Blue is always the first model and orange the second. Choose over prompt-experiment-lab when the model changes and the prompt does not.',
  category: 'AI - Model Evaluation Scoreboard',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
