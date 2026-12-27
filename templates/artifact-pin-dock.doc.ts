import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Artifact Pin Dock',
  description:
    'Dock for everything an agent session made: a row of pinned tabs above one viewer sheet, with a data sources panel docked to the bottom edge. Pull request pins carry a ring drawn from their check results, and the pull request view pairs an expandable file diff with a merge box that lists checks, a failing log with Rerun, reviewers and Merge. File pins open as a rendered dashboard, a document or a table with a source view. Data sources show their command, cadence, run history and last output, and running one updates the pinned dashboard. Choose over ai-chat-artifact when the story is juggling several pinned files and pull requests, not one generated file beside a transcript.',
  category: 'AI Chat - Artifact Dock',
  componentsUsed: [
    'Avatar',
    'Button',
    'CodeBlock',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Markdown',
    'SegmentedControl',
    'Spinner',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
