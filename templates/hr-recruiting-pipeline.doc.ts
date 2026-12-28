import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Recruiting Pipeline (ATS)',
  description:
    'Applicant pipeline for one open role (Kestrel Labs senior platform engineer, fixed Jul 3 2026): a funnel whose five segments double as column headers, with people who reached each stage and pass rates between them; candidate cards with source, next step, interviewer verdict bars, and days waiting; drag and drop between stages; live search and an add-candidate form; and a Drawer for one candidate with written interview feedback and a week grid that only offers hours when every chosen interviewer is free. On phones the funnel becomes stage tabs. Choose over kanban-board when columns are hiring stages with conversion rates and interview booking rather than generic work items, and over hr-candidate-profile when the job is moving many people rather than studying one.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
