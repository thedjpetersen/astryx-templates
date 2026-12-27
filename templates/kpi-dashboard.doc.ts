import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'KPI Dashboard',
  description:
    'Operations overview for an API gateway. Four KPI tiles pick the metric shown in one large comparison chart, and a sortable, filterable route table scopes every number on the page to the selected route. A side rail covers signups by channel and daily availability.',
  category: 'Dashboard - KPI Summary',
  componentsUsed: [
    'Badge',
    'Button',
    'Card',
    'EmptyState',
    'Heading',
    'HStack',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'StatusDot',
    'Switch',
    'Table',
    'Text',
    'TextInput',
    'Tooltip',
    'VStack',
  ],
} satisfies AstryxPageTemplate;

export default template;

