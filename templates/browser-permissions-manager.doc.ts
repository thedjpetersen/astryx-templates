import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Browser Permissions Manager',
  description:
    'What an agent may do on each website, for a product called Porter. Sites run down a grid and read, click, fill, and submit run across it; every square is a button that goes from allow to ask to block, with a check, a question mark, or a bar so color is never the only cue. A last row covers every other site. The 384px checker takes any address, shows the four answers, names the rule that decided and the ones that matched less exactly, and lights up the winning row, using the same matching the agent does. Under it, times the agent had to ask, each with an Always button that writes the rule. Adding a site starts from a preset. Below 1160px the checker moves above the grid, and on phones each name sits over its four squares. Choose over extension-connection-popup when you set the rules for browsing, not the extension\'s connection.',
  category: 'AI Chat - Browser Permissions',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Selector',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
