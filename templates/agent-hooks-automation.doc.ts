import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Agent Hooks Console',
  description:
    'Rules that run around every tool call, for a product called Latch. Pick or type a call and watch it travel a rail from left to right: the agent asks, hooks before the tool, the tool runs, hooks after, the agent reads. Each hook lights up as matched, skipped, stopped, or not reached, a changed command shows what really ran, and a hook that asks waits there for Yes or No. The path is a real evaluation, so editing a condition, changing what happens, reordering, or switching a hook off changes it at once. The editor reads as a sentence (Runs, When, Then) beside a week of matches you can try again. Below 1100px the rail turns vertical. Choose over automation-rule-builder when rules guard an agent\'s tool calls and the point is seeing one call pass through them.',
  category: 'AI Chat - Automation Hooks',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
