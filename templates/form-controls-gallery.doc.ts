import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Form Controls Gallery',
  description:
    'Form-controls playground: a list of twelve Astryx inputs, a dotted bench that shows the chosen one at its real size, and a settings column. Red dimension lines and a Height / Text / Corners / Border readout are measured from the rendered control, so they stay true as size, width, status, help text, required, optional, disabled, read-only, loading and clear-button settings change. Below the bench are the live JSX (the line you just changed is lit) and every state at every size. A second view puts the same twelve controls, with the same values, into one working booking form that validates on submit. Below 1180px the settings move under the bench; below 820px the list becomes a Selector. Choose over form-page or form-wizard when the deliverable is the control catalog itself, not one real form.',
  category: 'UI Kit - Form Controls Gallery',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'CodeBlock',
    'DateInput',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MultiSelector',
    'NumberInput',
    'RadioList',
    'RadioListItem',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'Switch',
    'TextArea',
    'TextInput',
    'Tokenizer',
    'Typeahead',
  ],
} satisfies AstryxPageTemplate;

export default template;
