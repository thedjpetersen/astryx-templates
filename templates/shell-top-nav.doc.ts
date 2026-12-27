import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shell - Top Nav',
  description:
    'Billing application shell with a single TopNav bar and no sidebar: product mark, five sections with a sliding underline, command search and account. Overview pairs a scrubbable revenue chart with a month-end checklist, an invoice aging bar and a chase list; Customers, Invoices, Reports and Settings are working views over the same invoice store. Choose it for products with a handful of peer sections and full-width content.',
  category: 'Shell - Top Nav',
  componentsUsed: [
    'AppShell',
    'Avatar',
    'Button',
    'CheckboxInput',
    'CommandPalette',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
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
    'Switch',
    'Tab',
    'TabList',
    'Text',
    'TextInput',
    'TopNav',
    'TopNavHeading',
    'TopNavItem',
    'VStack',
  ],
} satisfies AstryxPageTemplate;

export default template;
