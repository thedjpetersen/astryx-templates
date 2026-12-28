import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Endpoint Security Policies',
  description:
    'Laptop security rules with their cost made visible. Five rules (screen lock, system updates, disk encryption, security agent, USB drives) list how many of 137 laptops follow each. The open rule pairs a slider for the setting with an Off, Remind, or Block switch, and a fleet map of one tiny laptop per employee grouped by team that recolors as the setting moves. Nothing changes until Publish; then laptops fix themselves in waves and offline ones wait. Picking a laptop names its owner and can grant a 14 day exception; exceptions show days left and can be renewed or removed. Choose over it-device-inventory when the job is setting fleet-wide rules rather than handling individual devices; choose over automation-rule-builder when rules are a fixed policy catalog with compliance counts, not a condition and action editor.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
