import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slash Command Library',
  description:
    'Write slash commands and try them in one place: a grouped catalog, an editor where each {{blank}} in the prompt becomes an argument with suggestions and a default, and a live composer with slash autocomplete, fillable argument slots, keyboard navigation and a preview of the exact prompt that will be sent. Covers new, duplicate, delete with undo, on and off, and name collisions. Narrow screens switch between Edit and Try. Choose over ai-chat-tool-stream when the story is configuring and testing the slash menu, not a live transcript.',
  category: 'AI Chat - Slash Commands',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
