import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'SaaS Landing Page Example',
  description:
    'Landing page for a release tool ("Relay") built around one idea: a rollout is a lap, and each platform is a lane. The hero is a running track seen from above with a control desk on the infield; it opens with one platform stopped by a failed check, and shipping the fix or undoing moves every lane together. Below it: a filterable release list with a detail panel, a crash-limit slider that recounts which past releases would have stopped, release notes written for two readers, a per-platform price calculator, a question list, and two-state email capture. Choose it when a web product needs its hero to be a working picture of the process it runs rather than a screenshot.',
  category: 'Marketing - SaaS Landing Page Example',
  componentsUsed: [
    'Badge',
    'Button',
    'Collapsible',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
