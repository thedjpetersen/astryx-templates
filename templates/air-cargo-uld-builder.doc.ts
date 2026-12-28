import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Air Cargo ULD Builder',
  description:
    'Load-planning desk for one freighter flight. A cross-section of the cabin shows two pallets at a time under the curved ceiling, with freight drawn as cartons, crates, drums, cool boxes and machinery; a deck plan below holds all 24 positions. Choosing a waiting shipment previews where it packs, refuses positions that are too low, too heavy or beside clashing hazardous goods, and suggests the best open spot. Loading moves the center-of-gravity marker inside its weight envelope and updates cargo, side balance and the close-out check, with undo.',
  category: 'Logistics - Air Cargo ULD Builder',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
