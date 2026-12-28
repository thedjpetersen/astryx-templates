import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Error Events Monitor',
  description:
    'Sentry-style monitor for grouped production errors. An hourly event chart with the release marked sits over a triage list with regression spark bars, users and owner; a side panel holds the stack trace with source lines, tag shares, assign and resolve. Pressing an hour filters the list, and the selected issue lights its share of the chart. Choose over agent-events-dashboard when the work is triaging grouped errors, not watching a live feed.',
  category: 'AI Chat - Error Monitoring',
  componentsUsed: [
    'Button',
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
  ],
} satisfies AstryxPageTemplate;

export default template;
