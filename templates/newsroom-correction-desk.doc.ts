import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Newsroom Correction Desk',
  description:
    'Corrections desk for a newspaper. A list of published stories with mistakes to fix (metro investigation, recipe, obituary, sports) sits beside the story itself, set in serif with a live word by word redline of what was published against what it should say. Each change is decided in place on a card with the reason, the source and an editable replacement; retyping it redraws the redline. The side panel rates how serious the mistake is on a four step ladder (quiet fix, clarification, correction, editor\u2019s note), which decides where the reader note runs and who approves. The note writes itself from accepted changes and can be edited. Other places the story ran are ticked off, and changing the text clears approvals already given. Publishing swaps the corrected text and dated note into the story. Choose over decision-log-rfc when the artifact is published prose with inline edits, and over legal-doc-review-analysis when readers, not counterparties, see the result.',
  category: 'Media - Newsroom Correction Desk',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
    'TextArea',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
