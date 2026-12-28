import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Test Runner',
  description:
    'Console for a test run: totals with one block per test, search and filters for failed, slow and skipped, and a file tree with duration bars; the selected test shows why it failed, expected against received, the source line, its output and past runs; a timeline puts every file on its worker. Runs play back live, and each failure clears its own way: an edit, an accepted snapshot, or a retry. Watch reruns after an edit. Below 1000px a test opens in a Drawer. Choose over code-review-diff-queue when the subject is tests, and over logs-explorer when rows are verdicts.',
  category: 'Coding - Test Runner',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
