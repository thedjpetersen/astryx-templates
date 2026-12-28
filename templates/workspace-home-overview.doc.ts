import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Workspace Home',
  description:
    'A team’s home page for its assistant, for a city bike share called Magpie: what is running, what needs an answer, and what came out. A large composer with four quick starts sits on top. Every running session is drawn as a road whose stretches are its steps, as long as they take, with a bike where the work is now. Time really passes, so roads fill and finished sessions drop into Recent. One question waits in yellow with Send it and Read it first. Pinned work is shown as pictures (a station map, rides by hour, van shifts) that open large and can be unpinned. Any session opens a Drawer with its steps, what each one found, and Stop, which can be undone. Recent can be searched. Below 980px it becomes one column. Choose it over ai-chat-workspace-landing when people come back to see what happened, not to start a chat.',
  category: 'AI Chat - Workspace Home',
  componentsUsed: [
    'Button',
    'Dialog',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
