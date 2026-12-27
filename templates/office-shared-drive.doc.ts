import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shared Drive Manager',
  description:
    'Team file drive: a rail of drives and nested folders, folder tiles and file cards with drawn previews or a sortable list, multi-select with move, star and trash, drag onto folders, upload progress, keyboard movement and quick look, plus an inspector with who can open the file, role changes, facts and an activity log. Folder counts, drive sizes and the storage bar are summed from one list of items. Choose over file-browser-preview when the surface is about owning, sharing and storing documents, not reading code in a repository.',
  category: 'Office - Drive',
  componentsUsed: [
    'Avatar',
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'Dialog',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Tab',
    'TabList',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
