import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Skill Package Detail',
  description:
    'Registry page for one installable agent skill: identity with an Enabled Switch, an install command that rewrites itself per package runner and version, and Files and Versions tabs beside a 296px facts column (version picker, install trend, triggers, permissions, visibility). Files is a tabbed code browser with syntax color, selectable line ranges and a rendered Markdown preview. Versions is a timeline whose inline diffs are computed from the real files of each version, with pin and view actions. Choose over diff-viewer when diffs live inside a package\'s version history, and over settings-extension-catalog when the surface is one package\'s detail, not a catalog grid.',
  category: 'Content - Package Detail',
  componentsUsed: [
    'AlertDialog',
    'Breadcrumbs',
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Markdown',
    'SegmentedControl',
    'Selector',
    'Switch',
    'TabList',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
