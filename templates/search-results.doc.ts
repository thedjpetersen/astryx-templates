import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Search Results Page',
  description:
    'Developer-docs search that ranks as you type: 240px facet rail with live counts (type, product, updated), ranked results with stemmed-term highlighting, jump-to-section links and a per-page match map showing where hits fall, spelling repair, best-match or newest sort, and a 460px page preview that steps through matches. Rail and preview become Drawers on small screens. Choose over table-index-detail when people are reading passages of text rather than comparing records.',
  category: 'Tools - Search Results Page',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'Pagination',
    'SegmentedControl',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
