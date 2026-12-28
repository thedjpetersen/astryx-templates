import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Feature Adoption Cohort',
  description:
    "Shows whether teams that try a feature keep using it. A one-line answer sits over curves by team size, standing on a cohort table that shares the same week columns, with a line across the table where something shipped. Choosing a square draws that group's curve, a hundred dots of who stayed, and how it compares with the usual. Picking a habit, such as inviting two people, splits the curve into teams that did it and teams that did not and redraws the table. Switch between three features and four team sizes; arrow keys walk the table. Choose over a chart dashboard when the question is whether people come back.",
  category: 'SaaS - Feature Adoption Cohort',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
