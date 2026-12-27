import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Notebook / Report Page',
  description:
    'Analytics notebook with SQL that actually runs: text, input, SQL, chart and table cells in one document column, a syntax-highlighted SQL editor with inline errors, dependency-ordered reruns with stale markers, a chart and a bar table that read query results, and an outline rail that draws cell dependencies and reorders by drag or keyboard. A Report view hides the code. Choose over dashboard templates when the reasoning and the queries need to sit beside the numbers.',
  category: 'Tools - Notebook/Report Page',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Markdown',
    'MoreMenu',
    'SegmentedControl',
    'Selector',
    'Spinner',
    'TextArea',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
