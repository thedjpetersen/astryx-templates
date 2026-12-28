import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Terminal Agent Console',
  description:
    'A coding agent that lives in a terminal, driven from the keyboard. Four box-drawn panes hold sessions, a streaming transcript with an expandable tool tree and inline diffs, the plan, and the files changed. A slash command menu opens above the prompt and a status line shows mode, model and context. On a phone it becomes one pane at a time with a key row. The terminal stays dark on a themed backdrop. Choose over ai-chat-tool-stream when the surface should read as a terminal, not a product chat.',
  category: 'AI Chat - Terminal TUI',
  componentsUsed: ['Text'],
} satisfies AstryxPageTemplate;

export default template;
