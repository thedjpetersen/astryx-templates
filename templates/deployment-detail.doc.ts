import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Deployment Detail',
  description:
    'Single deployment from queue to live: a summary panel with page preview, domains, source and build history, a stage waterfall compared with the previous build, and an always-dark terminal with foldable stages, live search, a warning filter and a deterministic Redeploy replay. Checks and Output tabs show web vitals and route sizes against budgets.',
  category: 'Tools - Deployment Detail',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Tab',
    'TabList',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
