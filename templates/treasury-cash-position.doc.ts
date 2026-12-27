import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Treasury Cash Position',
  description:
    'Cash across five banks and four currencies, and what sits idle above each account floor. An allocation bar groups it by return, currency, or bank and filters the accounts; a 14-week maturity ladder shows money coming back against payments due. The sweep planner picks an account, an amount, and a fund or Treasury bill, then shows the yearly gain, the balance left, the lowest cash week, and the fund limit, with the plan drawn as a dashed block on the ladder. Making the sweep updates every number and can be undone. Deterministic fixtures with fixed exchange rates.',
  category: 'Finance - Treasury Cash Position',
  componentsUsed: [
    'Layout',
    'LayoutHeader',
    'LayoutContent',
    'LayoutPanel',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
