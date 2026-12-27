import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'AI Chat with Tool Stream',
  description:
    'Full-height agent chat focused on tool execution. Tool calls group into runs: collapsed, a run is a pile with a latency strip and failure count; open, it is a live waterfall whose rows expand to JSON arguments and output. One clock drives running calls, a side panel that totals and ranks every call (filter by tool, sort by slowest), and a follow-up queue that sends itself when a run ends. The top bar has a context-window Popover with a token breakdown and compaction. Below 1160px the panel becomes a Drawer. Choose over ai-chat-artifact when the story is how the agent worked, not a generated artifact.',
  category: 'AI Chat - Tool Calls',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
