import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'AI Research Memo',
  description:
    'Finished legal research memorandum, read and cite-checked by the lawyer who signs it: a 256px outline with the strength of each conclusion and a list of authorities, a serif memo in question, short answer, and numbered analysis order, margin notes beside each paragraph with the court, pinpoint page, and quoted passage, and a map of which cases follow or disagree with each other. Confirming a citation updates the text, margin, and header; taking one out strikes its sentence and recalculates the strength of that conclusion. Exports to Word or plain text with unchecked citations marked. Choose over legal-ai-assistant-workspace when the conversation is over and the document is the product; choose over doc-comments-review when the margin holds legal authorities, not discussion; choose over source-citation-popover for the whole memo rather than the citation popover alone.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
