import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Advanced Mail Search',
  description:
    "Operator-chip mail search surface: a query field holds structured chips (from, has, label, in, after, before, plain words) with a combobox tail that suggests operators, people and labels with result counts; a chip's operator toggles \"not\" and its value turns back into text to edit. Below it, From / Has / Label / Folder Popover menus show how many results each option would leave, and a month chart draws one block per message and sets the date range by click or drag. All of them read and write the same chip list. A 248px rail of saved searches with live counts supports save, update and remove; results are grouped (Best matches, then by month) with highlighted words and file chips, beside a 392px preview that offers one-click refinements. When nothing matches, the EmptyState names which chip to drop and what that would find. Choose over search-results when the query is a structured, operator-chip mail query with a two-way filter builder and saved searches, not a generic ranked results page; over inbox when the list is a query result set with relevance grouping, not a folder; over messaging-shell when the surface is asynchronous mail search, not a live chat stream; over table-split-pane when rows are grouped search hits; over command-palette-launcher when search is a full page, not a modal palette.",
  category: 'Mail - Search',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'Popover',
    'SegmentedControl',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
