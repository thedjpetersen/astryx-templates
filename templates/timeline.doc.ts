import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Timeline',
  description:
    'Service audit timeline: newest-first events on a connector rail beside sticky date markers, under a six-day overview strip that plots every event by time and type. Type filter pills with live counts, person and text filters, value changes shown inline with a diff Popover, an alert chart, and an incident focus that isolates one incident and shows the time between its steps. A note field adds to the timeline. Choose it for audit logs, deploy histories and activity feeds where order and cause matter.',
  category: 'Content - Timeline',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Popover',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
