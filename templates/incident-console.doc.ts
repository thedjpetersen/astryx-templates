import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Incident Console',
  description:
    'On-call incident desk: a per-service timeline whose bars fade as incidents are acknowledged and mitigated, dense rows grouped by state with inline status menus, severity and service filters, and a resizable inspector with a state pipeline, alert signal chart, suspect deploy rollback, responders, runbook and update log. Frame-first tracker archetype: rows and lanes, not cards.',
  category: 'Tools - Incident Console',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Resizable',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
