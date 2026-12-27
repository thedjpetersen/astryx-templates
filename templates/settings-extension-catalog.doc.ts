import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Extension Catalog Settings',
  description:
    'Extension marketplace and governance settings in a directory + inspector frame: Discover, Installed, and Published tabs, a Personal/Workspace install scope in the header, a searchable two-up directory with counted category chips, and a docked inspector (Drawer on small screens) with a live install or update action, an on/off Switch, and per-permission Switches marked Read, Write, or Network. Installed rows show version, granted permissions, last use, admin locks, and a MoreMenu whose Uninstall opens an AlertDialog. Choose it when people browse, install, and set permissions on add-ons; choose settings-secrets-env when the rows are stored values.',
  category: 'Settings - Extension Catalog',
  componentsUsed: [
    'AlertDialog',
    'Banner',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'Tab',
    'TabList',
    'TextInput',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
