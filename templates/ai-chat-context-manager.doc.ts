import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Context Window Manager',
  description:
    'Workspace for managing what fills an AI session context window. A tall budget bar draws every loaded item at its true size, colored by source, with a draggable marker for the compaction point and a second bar for what would survive it. Below, a searchable list of files, skills, tool results and messages links to the bar on hover, and each row can be pinned through compaction or evicted, with undo and an evicted list to load from again. A side column forecasts turns until compaction and shows the cost of rereading the window each turn plus spend per model. Choose over ai-chat-tool-stream when the story is what fills the window and what it costs, not the conversation itself.',
  category: 'AI Chat - Context Window',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
