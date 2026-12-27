import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cloud Cost Analyzer',
  description:
    'Cloud spend page built around one question: where will the month land? A forecast sentence and budget bar sit over a daily stacked chart with hatched forecast days, a budget pace line, and callouts on unusual spend that explain the cause. Regroup by service, region, or team, drill in from the ledger, and read any day by pointer or arrow keys. Savings levers and a commitment slider change the forecast days they touch and move the budget sentence. Choose it for spend exploration; choose kpi-dashboard for point-in-time metrics.',
  category: 'Operations - Cloud Cost Analyzer',
  componentsUsed: [
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
