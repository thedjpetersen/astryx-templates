import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sandbox Quick Settings',
  description:
    'Gear-menu quick settings shown beside the answer they change: a 372px panel with model rows, a five-bar effort picker, a temperature slider with live next-word odds, and permission levels, next to a conversation where each control rewrites one visible part (paragraphs, steps with time and price, a word, or whether an action runs or waits for approval). Includes a time comparison with your default, Undo and Make default, sandbox restart and sync, and a reset dialog gated on typing RESET. On phones the panel docks to the bottom half. Choose it over ai-workspace-settings-modal for fast per-chat settings, not a full settings dialog with navigation.',
  category: 'AI Chat - Quick Settings',
  componentsUsed: [
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Spinner',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
