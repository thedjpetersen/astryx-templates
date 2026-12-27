import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'API Request Explorer',
  description:
    'API client with a request collection, searchable history, and a split request and response view. Method and path bar, editable params and headers, a highlighted JSON body editor with line-level errors, and cURL, JavaScript, and Python snippets. An in-file server answers for real: a missing key returns 401, broken JSON 400, a missing field 422. Each response shows status, a latency bar by phase, a foldable JSON inspector with find, headers, and a timing waterfall with past sends to restore. Writes to production ask first.',
  category: 'Operations - API Request Explorer',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
