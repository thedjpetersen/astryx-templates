import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Drag-to-Rank Board',
  description:
    'One ranked roadmap with a live capacity line, built from raw pointer events with no drag library. The lifted row follows the pointer 1:1, neighbors spring apart to preview the slot, and the list scrolls itself near its edges; on the keyboard Space lifts, arrows move, Space drops and Escape puts it back. The line where the quarter runs out moves while you drag, and the outcome panel shows what the held order would ship: new revenue against the published order, a packed capacity column, weeks by team, and undoable changes. Rows carry up and down badges since the last publish and warn when a project is ranked above one it needs. Choose over kanban-board when the surface is one ordered list whose sequence is the decision.',
  category: 'Interaction - Drag-to-Rank Board',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Kbd',
    'Toast',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
