import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Message Collaboration',
  description:
    'Shared AI chat reviewed by a team, laid out as a document with comments in the margin. Threads hang from the exact words they discuss, sit level with their highlight, and move aside for the thread being read. Selecting text in any message starts a new comment, @ lists teammates and the assistant, and mentioning the assistant gets a reply inside the thread. Messages carry reactions, copy and forks, and results render as an interval chart and a rollout schedule. A share dialog sets access per person and for the link. Narrow widths fold each thread to one line under its message. Choose over ai-chat-tool-stream when the story is people reviewing a shared transcript, not agent tool execution.',
  category: 'AI Chat - Collaboration',
  componentsUsed: [
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Popover',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
