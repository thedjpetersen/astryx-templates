import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Table with Inline Expansion',
  description:
    'API endpoint registry with 44px rows that open in place. The panel under a row shows an hourly traffic, error, and latency chart, runtime facts, related routes that open on click, and Copy cURL and Deprecate actions. Search, method, and status filters also drive the KPI strip.',
  category: 'Table - Inline Expansion',
  componentsUsed: [
    'Button',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
    'StatusDot',
    'Table',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
