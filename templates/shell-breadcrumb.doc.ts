import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Shell - Breadcrumb Driven',
  description:
    'Company directory shell where the Breadcrumbs trail carries the navigation: ancestor crumbs go up, the current crumb opens a menu of siblings, and an icicle map draws the whole organisation by headcount with the current path filled in. Below sit the team or people list, a details panel and company-wide search. Choose it for deep hierarchies where a nav rail would only repeat the trail.',
  category: 'Shell - Breadcrumb driven layout',
  componentsUsed: [
    'Avatar',
    'BreadcrumbItem',
    'Breadcrumbs',
    'Button',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Text',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
