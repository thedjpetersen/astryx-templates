import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Secrets & Environment Settings',
  description:
    'Secrets and environment settings for a deployment: a Production/Preview/Development switch over Collapsible sections for variables, webhooks, and repositories, with a docked access log that records every show, copy, rotate, and delete as it happens. Demonstrates masked values that hide again on a 12 second countdown, copy feedback, a rotation Dialog with an overlap window, an inline add form with name validation and NAME=value paste, webhook delivery bars with test sends and autosaving Switches, and two-step destructive confirms (AlertDialog delete, typed-name Dialog disconnect).',
  category: 'Settings - Secrets & Environment',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'Collapsible',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Spinner',
    'Switch',
    'TextInput',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
