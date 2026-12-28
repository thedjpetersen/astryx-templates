import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Data Catalog & Lineage Explorer',
  description:
    'Dataset catalog where lineage is traced column by column. The 288px start panel searches table and column names, filters by tag, and groups datasets into marts, dashboards, staging and sources; the page shows a table’s description (edited in place), owner, freshness, checks and removable tags above Lineage, Columns and Usage tabs. Lineage is a custom StyleX and SVG graph of table boxes joined column to column by curves: pointing at a column previews its path both ways, pressing keeps it, and the notes below list each step with the expression that made it and everything that would change with it. Columns shows types, meanings, empty rates and checks, and each row jumps to its trace; Usage charts eight weeks of queries and who runs them. Below 1000px the list opens in a Drawer; on a phone the graph becomes one top-to-bottom column. Choose over table-index-detail when a selection needs a node graph rather than a flat metadata pane.',
  category: 'Data - Data Catalog & Lineage Explorer',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'TabList',
    'TextArea',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
