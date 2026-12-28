import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tool Renderer Gallery',
  description:
    'Six ways to show what a tool gave back, met in the order one agent used them to answer "Why did signups drop on Tuesday?", for a product called Facet. A sortable query table with rate bars, a two-line chart with a readout and a release marker, a file tree with change counts, a word-level change view in one column or side by side with Keep and Undo, a terminal that runs again, and a web page before and after the fix. Every result shares one frame: what ran, how long it took, and a switch to the raw data. A header control puts all six into working, done, or failed, and trying one again fixes only that one. The list of renderers follows the scroll and becomes a strip below 1000px. Choose over ai-chat-tool-stream when each tool deserves its own result, rather than many uniform calls in a row.',
  category: 'AI Chat - Tool Renderers',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Spinner',
  ],
} satisfies AstryxPageTemplate;

export default template;
