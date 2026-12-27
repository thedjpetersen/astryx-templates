import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Compaction Inspector',
  description:
    'Long agent chat whose transcript is crossed by pleated lines, one per compaction. Messages above a line turn quiet because the agent only has their summary, and a failed compaction offers Try again. Inspecting a line opens a panel with tokens freed, a waterfall from before to after by category, and a diff-style list of every item that was summarized, dropped, added or kept. Restoring an item puts its tokens back in the waterfall, the transcript line and the context gauge. A Summary tab links each line back to the message it came from. Choose over ai-chat-context-manager when the story is what one compaction did to the context, not steady-state budget tuning.',
  category: 'AI Chat - Compaction',
  componentsUsed: [
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Spinner',
    'TabList',
  ],
} satisfies AstryxPageTemplate;

export default template;
