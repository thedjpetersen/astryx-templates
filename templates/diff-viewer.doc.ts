import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Diff Compare Viewer',
  description:
    'Pull request review across several files: split or unified diff with syntax color, word-level highlights, foldable context and line-number gutters that start a comment, inline threads with replies and one-click suggested changes, a file rail with review progress, per-file Viewed state, and a review form with a verdict.',
  category: 'Tools - Diff Compare Viewer',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
