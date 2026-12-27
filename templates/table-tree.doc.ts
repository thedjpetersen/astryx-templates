import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tree / Hierarchical Table',
  description:
    'Shared-drive file manager as a treegrid: rounded guide lines with the selected branch highlighted, per-row usage micro-bars that show file-type composition, tree-aware search and type filters, sibling sorting, expand/collapse all, and a docked inspector (BottomSheet on small screens) with a folder treemap, version history, rename, star, and trash with undo.',
  category: 'Table - Tree/Hierarchical List',
  componentsUsed: [
    'Avatar',
    'BottomSheet',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
