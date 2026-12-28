import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Schema Designer (ERD)',
  description:
    'Visual schema editor with live SQL. A canvas that pans and zooms holds draggable table boxes joined by right-angled lines with crow’s foot ends (fork for many, two bars for exactly one, a ring when there may be none); dragging the dot beside a column onto another table creates the reference and matches its type. The 392px end panel edits the selected table, with one column open at a time for name, type, what it points to, primary key and optional, above the SQL for the whole schema in Postgres, MySQL or SQLite with the selected table marked. Checks for missing keys, repeated names and mismatched types run on every edit, and a mismatch offers its fix; undo, redo, tidy up and fit are built in, and arrow keys move a table. Below 1000px the panel opens in a Drawer. Choose over table-index-detail when the work is spatial modeling with derived output rather than browsing.',
  category: 'Data - Schema Designer (ERD)',
  componentsUsed: [
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
