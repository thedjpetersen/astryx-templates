import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Form Page',
  description:
    'Account settings page with a scroll-spy section nav, label-left / card-right sections (profile card with cover picker, contact, billing address, notification matrix), blur-time validation, per-section revert, and a floating save bar that lists unsaved changes and saves on Cmd/Ctrl+S.',
  category: 'Form - Page',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'FormLayout',
    'Heading',
    'Icon',
    'Kbd',
    'Layout',
    'LayoutPanel',
    'Selector',
    'Text',
    'TextArea',
    'TextInput',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
