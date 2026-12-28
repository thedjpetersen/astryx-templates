import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Warehouse Slotting Optimizer',
  description:
    'Warehouse plan of six aisles and 120 slots shaded by picks or by walking, with the route from the packing table drawn to the chosen slot and miles walked shown over each aisle. A panel offers the best swap for that slot and the five biggest savings left. Swapping recolors the plan and lowers the miles walked a day; heavy goods are refused outside the strong racking. Includes product search, choosing any other slot by hand, undo, and sending swaps to the crew.',
  category: 'Logistics - Warehouse Slotting Optimizer',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
