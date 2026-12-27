import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Context Compaction Inspector',
  description:
    'Inspector for one conversation-compaction event. A token flow draws the before and after budgets as segment bars on one scale, joined by ribbons, with a category key that filters the page. Below, a TabList switches between a comparison (raw messages beside a summary whose lines link to their source messages, with missing messages flagged and a pin that keeps any message word for word) and a context tree with per-node token meters. Pins update the flow, totals, and tree live. Provenance and budget, not a line-level code diff.',
  category: 'AI Chat - Context Inspector',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'Tab',
    'TabList',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
