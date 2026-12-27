import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Chat Navigator Furniture',
  description:
    'Long AI chat with three linked ways to find your place: a recap panel with a short summary, one open task and a timeline of milestones; the transcript, opened at the first message you missed; and a minimap rail drawn from the measured transcript with a draggable window and hover previews. The timeline fills as you read past each milestone, and choosing a milestone or dragging the minimap moves everything together. A files dialog lists changes with diffs that link back to the message that made them. Narrow widths replace the panel with a segmented milestone strip. Choose over ai-chat-tool-stream when the story is orienting inside a long conversation, not tool execution.',
  category: 'AI Chat - Navigation',
  componentsUsed: [
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
  ],
} satisfies AstryxPageTemplate;

export default template;
