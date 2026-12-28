import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Command Palette Launcher',
  description:
    'Keyboard launcher over a live issue list. Commands form a tree: typing searches every level at once, lights up the matched letters and shows the path to nested results; Enter opens a level or runs it, Backspace or Escape goes back. Status, assignee, priority, labels, views, theme and new issues all change the list behind it, with undo. Command K opens it, and S, A, P or L jump straight to a level for the chosen issue. Choose it when commands should act on real content; use the CommandPalette component alone for plain navigation search.',
  category: 'Navigation - Command Palette',
  componentsUsed: [
    'Button',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
