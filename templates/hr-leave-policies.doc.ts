import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Leave Policy Administration',
  description:
    'Leave policy designer for a People team (Kestrel Labs, fixed 2026 calendar): a 264px rail of four policies (vacation, sick, parental, sabbatical); days a year by tenure as four adjustable steps; a fifteen-month balance simulator drawn as a curve with a holding limit, days lost at year end, and month buttons that take time off; rules for when days arrive, the limit, roll over, and borrowing ahead; a pinned bar listing unpublished changes with discard and publish; and a 336px panel that recomputes nine teammates’ January 1 balances before and after the change. Choose over time-off-planner when the job is changing accrual rules and seeing who they affect rather than requesting days off, and over automation-rule-builder when the rules are balances with employee impact rather than condition-action automations.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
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
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
