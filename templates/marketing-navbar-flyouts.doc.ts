import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Navbars & Flyout Menus',
  description:
    'Three navbars for Tessel, a shop that sells eight handmade tiles, each on its own working site front. Glide slides and resizes one panel between four menus, including a calculator for how many boxes you need; Unfold opens the bar itself and lays whichever tile you point at across the page; Rooms puts a utility row and tile search over a menu for each room that you can order samples from. Menus open on hover for a mouse and on press for touch and keyboard, Arrow Down moves in, Escape closes and returns focus, and one sample box is shared by all three. A Desktop / Phone control swaps in the phone bars: a drill-down drawer, an unfolding sheet and an accordion, which are always used below 1000px. Choose over shell-top-nav for a marketing site, not an app shell, and over marketing-hero-showcase when the menus are the exhibit.',
  category: 'Marketing - Marketing Navbars & Flyout Menus',
  componentsUsed: [
    'Button',
    'Collapsible',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'StatusDot',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
