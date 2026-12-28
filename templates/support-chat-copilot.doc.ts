import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Support Inbox with AI Copilot',
  description:
    "A live support inbox where the reply is already written and every claim can be checked, for a shipping company called Clearway in blue. Three panes: conversations at 312px with a wait time on each, the chat, and Copilot at 392px. Copilot shows what it looked up in the account, then a suggested reply with numbered sources; pressing a number opens the help article with the exact line highlighted. The reply can be plain, shorter, or warmer, and using it puts it in the message box to edit before anything is sent. After sending, the customer types and answers, and Copilot offers to close the conversation. Questions typed to Copilot are answered from the same help articles, or it says none cover it. Yellow notes stay inside the team. Below 1180px the list gives way to the chat and Copilot; on a phone it is one pane at a time. Choose over shared-team-inbox when one person works live chat with a copilot, not a team sorting mail; choose over messaging-shell when the traffic is customers, not coworkers; choose over ai-chat-tool-stream when the AI helps a person answer and is not in the conversation itself.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
