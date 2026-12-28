import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sessions Attention Split',
  description:
    'Which agents are stopped because of you, for how long, and the one thing each of them needs. Every row carries a one-hour lane, thin while the agent worked and thick while it waited, beside an answer panel for approvals, questions, errors and finished runs. Answering sends the agent back to work and jumps to the next one; J, K, A, D and Z drive it from the keyboard. Choose over mission-control-kanban when the question is what is blocked on me right now, not full pipeline tracking.',
  category: 'AI Chat - Session Triage',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'Kbd',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
