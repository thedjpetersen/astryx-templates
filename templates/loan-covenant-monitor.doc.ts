import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Loan Covenant Monitor',
  description:
    'Six covenants in a credit agreement, each as a headroom gauge with its limit, the value today, and eight quarters of history against the limit that applied. A stress bench of scenarios and four sliders (earnings, new debt, rates, capital spending) recomputes every ratio from one set of loan inputs; a breach raises an alert that says what would cure it and opens a priced waiver request. A second chart shows how far earnings can fall before each covenant breaks. Deterministic fixtures.',
  category: 'Finance - Loan Covenant Monitor',
  componentsUsed: [
    'Layout',
    'LayoutHeader',
    'LayoutContent',
    'LayoutFooter',
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
