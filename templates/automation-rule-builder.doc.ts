import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Automation Rule Builder',
  description:
    'Lifecycle-hook rule builder with a dry run: a left rail lists hooks with a color fingerprint of their triggers and an on/off Switch; the editor opens with a generated sentence whose values are clickable color-coded pills, then action and timeout settings, condition rows for six types (event yellow, tool_call blue, tool_pattern purple, keyword pink, channel green, node orange) that expand in place to edit values and an Activates/Invokes/Both mode, add-condition chips, and a check.sh / config.json script viewer where the config is generated live. A docked panel evaluates six sample events against the unpublished rule and traces which conditions matched. Choose it for policy, alerting-rule, or filter-builder UIs over generic form templates.',
  category: 'Settings - Automation Rules',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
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
  ],
} satisfies AstryxPageTemplate;

export default template;
