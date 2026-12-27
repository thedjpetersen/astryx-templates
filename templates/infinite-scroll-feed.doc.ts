import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Infinite Scroll Page',
  description:
    'Company updates feed that really loads as you scroll: an IntersectionObserver sentinel, post-shaped Skeletons, and a clear end. A 224px view and team rail, a 680px reading column of editorial posts separated by hairlines, and a 300px discussion rail. Posts carry drawn attachments (latency chart, poll, code change, confidence intervals, illustration), reactions, bookmarks, follow, and inline comment threads, with a composer that adds to the top. Choose it for announcement, community or activity feeds that people read rather than scan.',
  category: 'Content - Infinite Scroll Page',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Popover',
    'SegmentedControl',
    'Selector',
    'Skeleton',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
