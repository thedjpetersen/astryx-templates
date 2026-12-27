import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Dunning Workbench',
  description:
    'Desk for winning back subscriptions after a declined card. A forecast and SVG recovery funnel sit over three retry rules (payday, weekends, dead cards), each showing the money it is worth, and a schedule board that puts every account on the same five weeks with declines, past tries, planned tries, and emails. Turning a rule on or off moves the planned tries and the forecast. The docked account panel has a calendar where any day can be tapped to add or drop a try, plus the next email and ways to close the account out.',
  category: 'Commerce - Dunning Workbench',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'Switch',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
