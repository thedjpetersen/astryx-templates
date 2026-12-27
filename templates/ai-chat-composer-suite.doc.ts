import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Agent Composer',
  description:
    'Chat page whose centerpiece is a full message composer: a queue tray with retry, edit and send now; attachment tiles with upload, failure and retry states; an editor that colors slash commands and file mentions in place; and a finder that opens above it for / commands, skills and @ files, with a detail pane for the highlighted row. The control row holds an add menu, dictation with a live waveform, a model picker with speed, cost and effort, a machine picker with prices and a locked row, a context ring with its breakdown, and Stop with a force-stop confirmation. Enter queues while the agent works and sends when it is idle. Choose over ai-chat-tool-stream when the story is everything you can send and where it runs, not how the agent worked.',
  category: 'AI Chat - Composer',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'Popover',
    'SegmentedControl',
    'Spinner',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
