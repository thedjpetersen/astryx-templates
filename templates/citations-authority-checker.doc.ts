import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Citation & Authority Checker',
  description:
    'A checker for the cases a legal memo relies on. A list groups them into fix before filing, use with care and good law, each with its own shape as well as color. Opening a case shows a one-line verdict, the memo’s quote beside the page of the opinion with differing words marked, a chart of what later courts did with it by year (followed, questioned, overruled), and better cases to cite instead. Replacing a case, correcting a quote and marking a case as read all move it between groups, and the memo can be approved only when nothing is left. Below 960px the list and the case take turns on screen. Choose over legal-research-memo when the surface is the check of every authority, not the memo text; choose over legal-ai-assistant-workspace when there is no conversation; choose over diff-viewer when the comparison is two quoted sentences, not files.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
