import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Workspace Switcher',
  description:
    'Every place someone works with their assistant, and what is going on in each without opening any of them. A list of six workspaces shows an icon, the latest line, a turning ring with the number of running agents, an unread count, and a number key. Beside it, a room takes on the color of the workspace you are looking at, with running work you can stop, messages from people and the assistant, who is there, and Open. Arrow keys look around, 1-9 jump, Enter opens, / searches names, people and messages, N makes a new one, and Alt with an arrow moves it. Workspaces can be muted, made the one you start in, archived and brought back. The dialog for a new one draws its icon and hashtag as you type and catches a taken name. On phones the list fills the screen and the room slides over it. Choose it over ai-chat-workspace-landing when the subject is moving between workspaces, not starting a chat in one.',
  category: 'AI Chat - Workspace Switcher',
  componentsUsed: [
    'Button',
    'Dialog',
    'Icon',
    'IconButton',
    'Kbd',
    'MoreMenu',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
