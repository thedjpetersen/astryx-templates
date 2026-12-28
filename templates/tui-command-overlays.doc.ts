import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Terminal Overlay Dialogs',
  description:
    'The four boxes a terminal agent opens on top of itself, all working: a fuzzy command palette that marks matched letters, a model switcher with speed, depth, price and effort, a permission prompt that explains each half of a command before it runs, and a help sheet with a filter. A themed index picks one, and choices change the terminal behind it. Choose over ai-chat-quick-settings or ai-workspace-settings-modal when the surface is a terminal product, not a token-themed web app.',
  category: 'AI Chat - Terminal Overlays',
  componentsUsed: ['Kbd'],
} satisfies AstryxPageTemplate;

export default template;
