import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Code - Terminal',
  description:
    'Dark, syntax-highlighted shell session that stays dark in both themes. Package-manager tabs rewrite every command for pnpm, npm, yarn or bun; clicking one command copies only that line, the header button copies them all, and neither includes the prompt or the output. Replay types the session out again. Choose it for install and setup guides; use CodeBlock alone for a source file.',
  category: 'Code',
  componentsUsed: ['Icon', 'IconButton'],
} satisfies AstryxBlockTemplate;

export default template;
