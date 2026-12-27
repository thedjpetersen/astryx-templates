import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Claims Recovery Ledger',
  description:
    'Payment-integrity ledger for money a health plan overpaid to providers. A five-stage recovery funnel, sized by the dollars that reached each stage, filters the ledger beneath it. Each case opens in place to what went wrong, a dated stage timeline, its evidence files, and one next step; a notice cannot go out until the missing files are attached. Moving a case forward re-sizes the funnel and raises the likely amount in the headline, posting a repayment moves it to Recovered, and the last change can be undone. Deterministic, cents-accurate fixtures.',
  category: 'Finance - Claims Recovery Ledger',
  componentsUsed: [
    'Layout',
    'LayoutHeader',
    'LayoutContent',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
