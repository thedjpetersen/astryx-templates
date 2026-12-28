import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'UI Elements Gallery',
  description:
    'UI-elements sheet with a loupe. Buttons, button groups, avatars, badges, status dots, tags and menus sit on one scrolling sheet; click any piece and the loupe enlarges it, draws its height, width and side padding, and offers its real props. The ring on the sheet marks the piece whose props match the loupe, so changing size or variant walks the ring across the sheet, and typed labels reach every matching piece. Groups and menus are live: view switcher, text styles, split save, shortcuts, column checkboxes. Below 1100px the loupe docks at the bottom with its settings in a BottomSheet. Choose when the deliverable is a reference of general-purpose atoms.',
  category: 'UI Kit - UI Elements Gallery',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'AvatarGroupOverflow',
    'AvatarStatusDot',
    'Badge',
    'BottomSheet',
    'Button',
    'ButtonGroup',
    'DropdownMenu',
    'DropdownMenuCheckboxItem',
    'DropdownMenuGroup',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'StatusDot',
    'Switch',
    'TextInput',
    'ToggleButton',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
