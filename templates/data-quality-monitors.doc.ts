import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Data Quality Monitor Console',
  description:
    'Monitor console for warehouse tables. The 392px start panel lists row count, freshness, empty value, average and column monitors with alerting ones first, each with today’s value against normal and a 16 day sparkline; the page states the selected problem as one sentence above a custom SVG chart of 30 days inside its normal range. The limit is edited on the chart itself: dragging the edge of the range or moving the Slider recounts how many days would have alerted, and Save re-sorts the list and the All, Alerting and Quiet counts. I’ll look into it, Snooze and Mute move a monitor between views and can be undone; a column monitor swaps the chart for a list of removed, changed and new columns. Below 1000px the monitor opens in a Drawer. Choose over logs-explorer or feature-gate-console when the surface is threshold tuning over warehouse tables, not log search or flag toggling.',
  category: 'Data - Data Quality Monitor Console',
  componentsUsed: [
    'Button',
    'Drawer',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
