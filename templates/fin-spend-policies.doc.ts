import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Spend Policy Builder',
  description:
    'Spend rules you can see working: two draggable approval lines over a dot plot of last month’s purchases, which recolors as each purchase moves between paying itself, a manager and Finance. Below are price caps that ask or decline, a receipt threshold and blocked kinds of shops. A side panel lets you try a purchase and see the exact route it would take, using the same rules, and a bar says how many June purchases a change would affect before you publish. Choose over expense-approval-queue when writing the rules rather than working through reports; choose over fin-corporate-cards when the rules cover everyone, not one card; choose over automation-rule-builder when the rules are money thresholds.',
  category: 'Workforce Finance',
  componentsUsed: [
    'Avatar',
    'Button',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'NumberInput',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
