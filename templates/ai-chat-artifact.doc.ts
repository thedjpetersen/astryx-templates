import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'AI Chat with Artifact',
  description:
    'AI assistant workspace with a conversation on the left and a versioned artifact sheet on the right. A version rail steps through saved versions of one SQL file, and a SegmentedControl switches between a live Preview (scored accounts on a draggable threshold strip plus a ranked table), highlighted Code with line references that attach to the composer, and a computed Changes diff with folded context. Below 900px the two panes swap in place. Choose over ai-chat-tool-stream when the story is what the assistant produced, not how it worked.',
  category: 'AI Chat - Artifact Page',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutPanel',
    'SegmentedControl',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
