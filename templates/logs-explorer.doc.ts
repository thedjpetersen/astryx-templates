import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Logs Explorer',
  description:
    'On-call log search: a docked facet rail (severity, service, region with live counts), a query bar that turns "service:billing" into a filter Token, a stacked severity histogram that doubles as a draggable time scrubber, and a dense 28px log stream with severity pills. Rows expand in place into a collapsible JSON payload with filter-by-value buttons and a trace waterfall. A Patterns view groups lines by template with sparklines, and Live tail streams a scripted hour of logs. Choose for dense, filter-heavy event streams; the facet rail becomes a Drawer below 1000px.',
  category: 'Dashboard - Monitoring',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
