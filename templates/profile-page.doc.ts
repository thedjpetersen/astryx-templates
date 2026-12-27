import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Profile Page',
  description:
    'People directory profile: identity with an illustrated portrait and Follow and Message actions, a year of work as 52 stacked weekly bars that filter the activity list, and Activity, Projects and About tabs beside a 300px column with a clickable reporting line, computed shared working hours, and contact facts. Every person in the org chart opens a full profile. Choose it for employee, contributor or member profiles where relationships and recent work matter more than counters.',
  category: 'Content - Profile Page',
  componentsUsed: [
    'Breadcrumbs',
    'Button',
    'Dialog',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'Selector',
    'StatusDot',
    'TabList',
    'TextArea',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
