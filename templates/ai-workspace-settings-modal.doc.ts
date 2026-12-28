import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Assistant Settings Modal',
  description:
    'Settings for a shared assistant called Aviary, open in a 920px Dialog over the dimmed conversation they change. A section list sits beside one scrolling panel. Model offers three birds, each bigger than the last, and a three-step effort bar; both rewrite the same example answer with its time and price, and the conversation behind follows. Memory lists what the assistant knows, to edit, remove, add to, or pause. Alerts sets what it tells you about and where. Spending draws the month against a limit you can move and says when it would run out. Delete covers a copy, a clean slate, and closing the workspace by typing its name, with 30 days to undo. The gear opens it again. Below 820px it fills the screen and sections become tabs. Choose over ai-chat-quick-settings when the subject is the whole settings surface, not a gear menu.',
  category: 'AI Chat - Settings Modal',
  componentsUsed: [
    'Button',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
