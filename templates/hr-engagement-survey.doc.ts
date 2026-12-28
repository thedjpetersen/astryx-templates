import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Engagement Survey Results',
  description:
    'Company survey readout for a people team: a semicircle recommend-score gauge with a marker for similar companies, the promoter split and a six-quarter trend beside a one-sentence finding, then a topics-by-teams heatmap sorted by how strongly each topic moves the score. Teams with too few answers stay locked. Choosing any square opens the exact question, the score against everyone and against similar companies, the answer spread and anonymous quotes in an end panel, with a button to turn it into a plan. Comment themes diverge critical versus happy, plans can be added and checked off, and the previous survey is one switch away. On phones twelve teams roll up into six departments. Choose over poll-survey-builder when reading results rather than writing questions; over hr-performance-review when the signal is how the company feels, not how one person performs.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Dialog',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
