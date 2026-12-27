import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sub-Agent Monitor',
  description:
    "Background-agent status tray docked to a chat composer. Shut, the tray is a row of step-segmented progress rings with counts; open, it lists each agent with its current step, elapsed time, and Stop, Retry, or Dismiss, plus bulk actions and a dismissed group. One clock advances the running agents, a waiting agent starts when the one it depends on finishes, and each agent reports into the chat as it ends. Any row opens a Dialog with that agent's transcript, step bar, tool output, error, retry, and a note field. Choose over ai-chat-tool-stream when the subject is a fleet of spawned agents and their lifecycle, not a single conversation's tool calls.",
  category: 'AI Chat - Sub-Agent Monitor',
  componentsUsed: ['Button', 'Dialog', 'DialogHeader', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader'],
} satisfies AstryxPageTemplate;

export default template;
