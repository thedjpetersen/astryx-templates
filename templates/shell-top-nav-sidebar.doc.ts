import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shell - Top Nav + Left Sidebar',
  description:
    'Cloud console shell with two-level navigation: a global TopNav (project switcher, sections, region filter, command search) over an AppShell whose contextual SideNav swaps groups per section. Content is a resource console with breadcrumbs, a load heat map, a filterable table with sparklines, and an inspector that docks on wide screens and becomes a Drawer on narrow ones. Choose it when each top-level section needs its own sidebar.',
  category: 'Shell - Top Nav + Left Sidebar',
  componentsUsed: [
    'AppShell',
    'Avatar',
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'CommandPalette',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'DropdownMenu',
    'EmptyState',
    'HStack',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'SideNav',
    'SideNavItem',
    'SideNavSection',
    'Text',
    'TextInput',
    'TopNav',
    'TopNavHeading',
    'TopNavItem',
    'VStack',
  ],
} satisfies AstryxPageTemplate;

export default template;
