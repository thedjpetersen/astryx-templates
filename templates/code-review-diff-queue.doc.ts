import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Review Queue',
  description:
    'Review queue for stacked pull requests: a stack drawn as a rail down to main, other reviews and the files of the open one on the left; title, check pills, verdict and every file of the diff on the right. Diffs are split or unified with word-level marks; a line number opens a comment, threads take replies and resolve, files fold once viewed. Approving offers the next review and makes the bottom of the stack mergeable, requesting changes asks for a summary, and a failed check opens its log and can run again. Below 1100px the queue moves to a Drawer. Choose over diff-viewer when the job is getting through many pull requests, not reading one comparison.',
  category: 'Coding - Review Queue',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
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
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
