import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Workspace Icon Studio',
  description:
    'Draw a workspace’s icon and see it everywhere while you do. A dotted stage shows it at 300, 64, 32 and 16 pixels, with optional guides. A panel sets the shape (six), the symbol (eleven drawn ones, or one or two letters), the colors (ten palettes or your own three), the fill (solid, fade, glow, split, rings, rays), the size and the angle. Below the stage it appears in a light sidebar, a dark sidebar, on a phone cut to the phone’s own shape, and in a browser tab beside messages. One function draws the SVG for all of it and for the SVG or PNG you download. If the colors hide the symbol, it says so and offers a fix. Undo, redo, shuffle and save all work, and saving updates the icon in the header. On small screens the stage stays pinned above the controls. Choose over workspace-switcher-hub when the task is designing a workspace’s identity, not moving between workspaces.',
  category: 'AI Chat - Workspace Identity',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Slider',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
