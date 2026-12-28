import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Public Changelog',
  description:
    'Public changelog for a drawing tool ("Splay") where the big releases can be used on the page: a box that snaps to its neighbours as you drag it, a smooth corner with its curvature comb, a poster whose ink follows its background, and a spring you can tune and play. The year sits at the top as stacks of changes on a time axis. Tell it which version you have and it counts what you missed, marks those releases, and draws a line where you left off. Filters by kind and a search that marks its matches stay in reach. Choose it for release notes that should be read and tried, not skimmed.',
  category: 'Marketing - Public Changelog',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
