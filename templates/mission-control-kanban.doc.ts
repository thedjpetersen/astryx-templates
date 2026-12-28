import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Mission Control Board',
  description:
    "Kanban for running agents, sorted by whether they need you: Needs an answer, Blocked, Running, Done. Cards show the live step and a token meter; answers and unblocks happen on the card and send the agent back to Running. The fleet's tokens a minute and the day's budget run across the top, and a drawer shows one agent's steps with hold, stop and a message box. Choose over kanban-board when the cards are live agents, not delivery tasks.",
  category: 'AI Chat - Mission Control',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
