import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Agent Events Dashboard',
  description:
    'One hour of everything a fleet of agents did, for a telemetry product called Relay. The heading counts events and names what stands out ("Code search timed out 23 times"). A stacked histogram shows events per minute by kind, with failures hanging below the line; drag across it to keep a few minutes and every number follows. Under it, one heat strip per kind shows how long things took on a log scale, with the typical and slowest times. The event stream can be searched or cut to failures, and a 392px end panel (a Drawer below 1180px) opens an event: what went wrong, where the time went, the JSON payload, and its neighbors in the session. A Live switch moves the clock. All of it reads one seeded list of events. Choose over agent-feedback-triage when the input is machine telemetry, not what people said.',
  category: 'AI Chat - Events & Automation',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
