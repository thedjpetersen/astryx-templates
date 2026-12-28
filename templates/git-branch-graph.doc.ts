import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Branch Graph',
  description:
    'Commit history drawn as lanes: one row per commit beside a single SVG of branches, merge curves and dots, with the message, parents and colored diff of the selected commit in a side panel. Hiding a branch frees its lane and the graph closes up; search dims what does not match; comparing two commits walks their parents, tints the range and adds up its files; checking out moves HEAD and reverting adds a commit to main. Below 1100px the commit opens in a Drawer. Choose over diff-viewer when the history is the subject, and over table-index-detail when rows need a drawn graph.',
  category: 'Coding - Branch Graph',
  componentsUsed: [
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
