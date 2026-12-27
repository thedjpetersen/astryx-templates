import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Feature Gate Console',
  description:
    'Feature-gate operations console: gates grouped by area with shape-coded status, rollout meters, two-hour traffic bars, on/off error rates and an immediate kill switch per row, beside a 420px panel with a failure alarm, a staged rollout Slider with Apply, linked request and error-rate charts, and a change log. Refresh advances telemetry so every change shows its effect. Choose over settings-secrets-env or automation-rule-builder when the job is running flags in production, not configuring them.',
  category: 'Tools - Feature Flags',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'MoreMenu',
    'SegmentedControl',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
