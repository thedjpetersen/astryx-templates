import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'CLI Pairing Console',
  description:
    "End-to-end device pairing in a split screen driven by one state: left, a scheme-locked dark terminal with an animated pixel mascot, startup output, the pairing code, a command log, and a pinned status line (waiting, connecting, connected with a ticking heartbeat, disconnected); right, the browser's authorization panel in four states, with the code in tracked cells above an expiry countdown, device facts, an ask-first Switch and Authorize, then pairing, success with 'You can close this tab.', and expired or declined with a new code. Choose over onboarding-guided-install when the flow is pairing an already-installed device via a short code, and over codeblock-terminal when the terminal pane is a live daemon status surface, not a code snippet.",
  category: 'Onboarding - Device Pairing',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
