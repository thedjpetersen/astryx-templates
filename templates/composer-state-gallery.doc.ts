import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Composer State Gallery',
  description:
    'Reference page for one agent-chat composer in six states: idle with suggestion pills, a slash command with its own options, an @mention list of people and files, a follow-up queue (Steered, Sending, Queued, Failed), a drag-over drop target, and stop escalating to a Force stop AlertDialog. A state switcher drives a live composer beside its enter, leave, and keyboard spec. The switcher also follows the composer, so typing "/" or dropping a file moves it. Below, all six states sit side by side as working specimens. Choose over ai-chat-tool-stream or ai-chat-artifact when the deliverable is the composer itself in every state, not a conversation.',
  category: 'AI Chat - Composer States',
  componentsUsed: ['AlertDialog', 'Avatar', 'Button', 'Heading', 'Icon', 'IconButton', 'Kbd', 'Layout', 'LayoutContent', 'LayoutHeader'],
} satisfies AstryxPageTemplate;

export default template;
