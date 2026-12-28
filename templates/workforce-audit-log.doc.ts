import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Admin Audit Log',
  description:
    'Tamper-evident record of who changed what across people, payroll, access and devices. It opens on the one thing to look at (failed sign-ins at 2 AM), then draws the week as a day-by-hour dot grid that filters the list. Search, person and system filters narrow records that sit on one sealed line; each carries a small stamp drawn from a code computed from its contents and the code before it, and a check recomputes the whole chain. The detail panel shows a before and after JSON diff with pay hidden until asked for, where it came from, and its neighbors in the chain. Showing hidden pay and exporting the CSV each add their own record. Choose it for compliance trails about people and actions; choose logs-explorer for developer log streams.',
  category: 'Workforce Platform',
  componentsUsed: ['Avatar', 'Button', 'Drawer', 'EmptyState', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'Selector', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
