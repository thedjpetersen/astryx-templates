import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Devices & Nodes',
  description:
    'The machines an agent session may use, for a product called Fern. A six-part board shows what the session can do right now (shell, browser, containers, GPU, Xcode, camera), worked out from what is attached: attach the Mac and Xcode lights up. Below it, devices are grouped as attached, ready, in use elsewhere, or not answering. Each row draws the machine, its last five minutes of rolling heartbeats with missed ones in red, its reply time, and Attach, Detach, or Take over. Opening a row shows segmented load meters, pairing details, rename, and forget. Adding a device gives a command or a code and waits for it to call home. On phones the heartbeats move under the device name. Choose over agent-events-dashboard when the subject is which machines an agent can reach, not what it did on them.',
  category: 'AI Chat - Devices',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'CodeBlock',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Spinner',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
