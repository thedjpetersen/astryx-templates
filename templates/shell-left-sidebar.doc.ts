import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shell - Left Sidebar',
  description:
    'Support-desk application shell: an AppShell with a collapsible SideNav (inbox views, channels and teams with live counts and an active indicator) beside a working three-pane inbox of queue list, conversation with reply and internal-note composer, and customer context. Every sidebar entry filters one conversation store, so resolving, snoozing or assigning updates the counts everywhere. Choose it when a persistent sidebar of filtered views is the main navigation.',
  category: 'Shell - Left Sidebar',
  componentsUsed: [
    'AppShell',
    'Avatar',
    'Button',
    'Dialog',
    'DialogHeader',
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
    'SideNav',
    'SideNavHeading',
    'SideNavItem',
    'SideNavSection',
    'Text',
    'TextArea',
    'TextInput',
    'VStack',
  ],
} satisfies AstryxPageTemplate;

export default template;
