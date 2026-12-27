import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Returns Triage',
  description:
    'Warehouse bench for deciding online returns, one case at a time. A searchable queue sits left, the inspection fills the middle (an SVG drawing with flaws you mark, a sent against arrived weight check, order history, and risk signals that add up to a score), and the decision docks right. Marking a flaw changes the grade, the grade limits whether the item can be restocked, repaired, or recycled, and the cost of the return is worked out as you choose a full, partial, swapped, or denied refund. Decided cases move to Done and can be undone.',
  category: 'Commerce - Return Triage Workbench',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'Slider',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
