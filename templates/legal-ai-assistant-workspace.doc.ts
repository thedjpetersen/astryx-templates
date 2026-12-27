import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Legal AI Assistant Workspace',
  description:
    'Matter-scoped legal AI workspace for a law firm: a 272px panel with past questions and a checklist of the documents an answer may use, a center column where each question gets a written answer whose sentences carry numbered citations, and a 456px panel that shows either the cited page with the quoted words highlighted or a draft built from the answer. Confirming or rejecting a passage changes its marker, the checked count, and the warning in the draft; turning a document off removes the points that rest on it from the next answer. Choose over ai-chat-tool-stream when the story is a cited answer rather than tool execution; choose over legal-research-memo when the surface is the conversation, not the finished memo; choose over matter-workspace when the hub is questions about documents, not deadlines and fees.',
  category: 'Legal AI',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'DrawerHeader',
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
    'Spinner',
    'Tab',
    'TabList',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
