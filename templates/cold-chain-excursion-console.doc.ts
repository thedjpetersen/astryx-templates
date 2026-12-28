import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cold Chain Excursion Console',
  description:
    'Review desk for medicine shipments that got warm or froze. A queue with small traces sits beside a large temperature record: the 2 to 8 °C band shaded, time above it filled, trip legs along the top, missing data marked, and a running total of warm minutes against the allowance. A cursor reads product or air temperature at any time. The rules suggest release, hold or destroy; going against them needs a written reason, and signing moves the shipment to Decided until it is reopened.',
  category: 'Logistics - Cold Chain Excursion Console',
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
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
