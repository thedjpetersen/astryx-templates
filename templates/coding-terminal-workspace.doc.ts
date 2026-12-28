import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Terminal Workspace',
  description:
    'Terminal beside the code it acts on: session tabs, scrollback as one block per command with exit code and duration, suggested commands, and a prompt with completion and history that runs git, pnpm, ls, cat and rg against a small project. A failing test marks its line in the source; fixing it changes git status, reloads the dev server and turns the next suggestion into a commit. Includes find in output, a command palette, a live Changes tab and a resizable split. Below 1000px terminal and code take turns. Choose over codeblock-terminal when commands must run, and over editor-file-tabs-shell when the shell leads.',
  category: 'Coding - Terminal Workspace',
  componentsUsed: [
    'Button',
    'CommandPalette',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'ResizeHandle',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
