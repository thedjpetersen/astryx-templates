import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Headings & List Patterns Gallery',
  description:
    'Type sheet and structure gallery for one theater company. The first sheet sets your own words in all nine heading sizes, with cap-height and baseline lines measured from the rendered letters. Four more sheets each pair a settings column with one live specimen: page headings (cover, plain, person, breadcrumb with a pager), section headings (tabs with counts, button, filter, rule) over a real task list, lists (multi-select with a bulk bar, selectable people, A to Z with sticky letters, a numbered order you can rearrange; three densities, optional lines), and an editable MetadataList. The task list is shared, so marking work done in one sheet changes counts and filters in another. Choose when the deliverable is heading and list patterns, not a product page.',
  category: 'UI Kit - Headings & List Patterns Gallery',
  componentsUsed: [
    'Avatar',
    'Badge',
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'List',
    'ListItem',
    'MetadataList',
    'MetadataListItem',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
