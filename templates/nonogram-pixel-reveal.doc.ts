import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Nonogram Picture Logic',
  description:
    'A small book of hidden pictures you uncover by counting. A ten by ten board with number ledges, a fill pencil and a leave-blank pencil, drag painting where the first square decides what the stroke does, numbers that fade as their run is finished and turn red when a line can no longer work, and undo. Help is worked out from the board as it stands: it tries every way the numbers fit in each line, picks the line that gives away the most, and draws why, with the runs pushed to one end and then the other and the shared squares in yellow. The last square opens the full color picture from where you touched, and it joins a sheet of six perforated stamps. The table takes a new color for each picture. Works by drag, tap and keyboard; on phones the squares size to the width. Choose over sudoku-logic-coach when the answer is a picture, and over drawing or pixel editor templates when the squares are something to work out, not to design.',
  category: 'Play - Nonogram Picture Logic',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
