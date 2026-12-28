import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'SQL Query Workbench',
  description:
    'SQL workbench whose queries run. A small engine inside the template parses the text and reads three bike share tables, so any edit returns its own rows: joins, where, group by, having, order by, limit, case, casts and common functions, with mistakes underlined in place and the closest name suggested. The 268px start panel expands tables into typed columns that insert at the cursor and lists saved queries with delete and undo; query tabs sit above a syntax-colored editor that grows with the text; results show as a sortable, filterable table, a chart whose axes can be changed, or both side by side, and copy as CSV. Run also answers to Ctrl+Enter, and a new query is named in a Dialog when saved. Below 1200px the result is one view at a time, below 900px the panel becomes a Drawer. Choose over a code editor template when the object is a query and its result.',
  category: 'Data - SQL Query Workbench',
  componentsUsed: [
    'Button',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
