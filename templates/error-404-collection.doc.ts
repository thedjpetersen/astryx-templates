import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: '404 & Error Page Collection',
  description:
    'Five full-screen error pages for a small ferry line ("Skerry"), one at a time behind a SegmentedControl: 404, 403, 500, 503, and offline. Every page is the same drawn sea with the code floating in it, a life ring for each zero, and its own sky and weather. Each one has a way out that works: a site search with a near-match suggestion, a crew code that is checked, a retry that succeeds on the second press, a text-me form during planned work, and saved pages with a lighthouse that brings the signal back. When it works the code sinks and the ferry sails across. Choose it when an error page should help people recover and carry some of the brand; for an empty list or a failed panel inside an app, use an EmptyState instead.',
  category: 'Marketing - 404 & Error Page Collection',
  componentsUsed: [
    'Button',
    'Icon',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
