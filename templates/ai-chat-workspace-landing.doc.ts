import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Assistant Landing',
  description:
    'First screen of an AI workspace before anything is asked: a greeting, a large centered composer with attach, model and machine pickers (live load, sleeping machines that wake), picture cards for recent chats with the ones that need you first, and starter skills that write a prompt and select the part to fill in. A workspace switcher swaps chats, skills and project, and sending turns the page into the chat. Choose over ai-chat-tool-stream when the surface is the empty-state launchpad, not an active transcript.',
  category: 'AI Chat - Landing',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'Spinner',
  ],
} satisfies AstryxPageTemplate;

export default template;
