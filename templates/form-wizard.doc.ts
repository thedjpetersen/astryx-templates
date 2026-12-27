import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Form Wizard',
  description:
    'Workspace-setup wizard: a vertical progress rail that doubles as a summary of the answers, one step at a time (workspace, team invites, plan and add-ons, review) with per-step validation above a pinned Back / Continue bar, and a live preview panel showing the workspace and its monthly bill.',
  category: 'Form - Wizard',
  componentsUsed: [
    'Avatar',
    'Badge',
    'Button',
    'CheckboxInput',
    'EmptyState',
    'FieldStatus',
    'FormLayout',
    'Heading',
    'Icon',
    'IconButton',
    'InputGroup',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'Selector',
    'Text',
    'TextInput',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
