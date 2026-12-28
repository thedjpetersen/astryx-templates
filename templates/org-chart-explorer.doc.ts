import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Org Chart Explorer',
  description:
    'A 40-person company on a canvas you can push around: cards with portraits, curved lines colored by department, teams that fold, open roles as dashed cards, and a dot for each direct report that turns red after the eighth. Drag to move, scroll to pan, zoom at the pointer, or use the small map. Search jumps to a person and opens the teams above them. Dragging a card onto someone, or picking a manager in the side panel, moves that person and their whole team, with undo. The panel shows the title, manager, team and chain up, or the whole company when no one is chosen. Choose over a tree list when the shape of the company is the point.',
  category: 'Business - Org Chart Explorer',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
