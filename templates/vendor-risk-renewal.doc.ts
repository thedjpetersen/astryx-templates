import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Vendor Risk Renewal',
  description:
    'Security review for contracts coming up for renewal. A 90 day runway stands every vendor on its renewal date with its score and number of problems; the chosen vendor opens below in two columns. The first is a custom SVG radar of eight security answers against last year and the lowest score accepted, with each score and what the vendor wrote. The second shows how long the SOC 2 report, penetration test, insurance and data agreement last against the renewal date, the conditions that follow from each problem, and the decision. Approve stays off until every problem has a condition and counts them in its label; a document that arrives clears its own problem, and a decision can be changed. Below 1000px the runway becomes a list and a vendor opens in a Drawer. Choose over procurement templates when the question is whether a vendor is safe enough to renew, not what it costs.',
  category: 'Security - Vendor Risk Renewal',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
