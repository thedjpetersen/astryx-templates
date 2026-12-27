import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Webhook Delivery Debugger',
  description:
    'Console for finding out why a webhook failed. Endpoint rail with health strips, a one-hour outcome chart that filters by time, and a delivery feed with attempt pips. The inspector explains each failure in a sentence and offers three tools: a retry timeline with countdown and the response to every attempt, a payload comparison that marks only fields whose type changed, and a signature verifier that computes HMAC-SHA256 live as the secret or body form changes. Resend one or all failures, pause an endpoint, or send a test.',
  category: 'Operations - Webhook Delivery Debugger',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'LayerProvider',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'Tab',
    'TabList',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
