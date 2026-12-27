import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Certificate & Key Inventory',
  description:
    'Certificates and keys on one expiry horizon: each row carries a bar from today to its expiry on a shared square-root axis, grouped by urgency, with automatic renewal points marked and expired items left of today. Rotate one, or everything due, in a click; the row shows the rollout across deployments and the bar grows to the new date, with undo. The detail panel has lifetime, places in use, chain of trust, fingerprint copy, and automatic renewal, plus a dialog to change issuer and algorithm with a before and after preview.',
  category: 'Operations - Certificate & Key Inventory',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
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
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
