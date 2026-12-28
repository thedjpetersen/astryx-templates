import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Query Performance Profiler',
  description:
    'Slow query profiler for a Postgres database. The 304px start panel ranks queries by time per day; the page shows one query’s time, the changes worth trying, and its execution plan as a custom StyleX and SVG tree where each step has its own time against the whole query and a log-scale line from rows expected to rows returned, so wrong guesses stand out. Turning a change on (an index, statistics, or sort memory) swaps in the plan it would produce, outlines the old times, re-ranks the list and totals the time saved in the header, where Copy SQL collects every planned statement. The 408px end panel holds the SQL with the part behind the selected step marked, plus that step’s reads, conditions and an explanation. Below 1200px a step opens in a Drawer, below 900px the list becomes a Selector. Choose over table-tree when rows are plan steps with costs and row estimates, not files.',
  category: 'Data - Query Performance Profiler',
  componentsUsed: [
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
