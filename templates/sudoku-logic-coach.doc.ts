import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sudoku with Pencil Marks',
  description:
    'A sudoku you can play, with an owl who can explain every move. The owl is a small working logic engine: from whatever is on the board it finds the easiest next step a person could see (last square, only home for a number, only number for a square, a number stuck on one line of a box, two squares sharing two numbers). A hint comes in two steps, first where to look, then why, and the why is drawn on the board with circles on the numbers that prove it, lines to the squares they rule out, and the answer on a yellow square. Three levels, big number keys with dots for how many are left, notes that rub themselves out, undo, mistakes shown only if you ask, and full keyboard play. On phones the nine keys become one row under the board. Choose over quiz or exam templates when the game is one shared grid with rules, and over nonogram-pixel-reveal when the answer is numbers rather than a picture.',
  category: 'Play - Sudoku with Pencil Marks',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
