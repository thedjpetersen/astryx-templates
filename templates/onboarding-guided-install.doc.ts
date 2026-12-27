import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Guided Install Wizard',
  description:
    'Connect-your-machine onboarding for a CLI agent node: a vertical step rail (choose your system, install the CLI, start the node, check the link) that expands the active step in place, with platform tiles, installer choices, copy-with-check commands, a live strip that goes from listening to connected, troubleshooting Collapsibles, and checks that run one at a time. A sticky link card draws the machine and the workspace, runs a heartbeat trace once they are joined, and fills in facts as they become known; skipping shows a warning Banner. Choose over form-wizard when steps gate on external device events (copy command, wait, verify) rather than form input.',
  category: 'Onboarding - Device Connect',
  componentsUsed: [
    'Banner',
    'Button',
    'Code',
    'Collapsible',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Spinner',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
