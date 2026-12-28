import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Join & Consent Cards',
  description:
    'One invitation to a shared workspace called Low Tide, and a plain answer to what those people get to see. On the left is a beach: things on the sand stay yours, things in the water are shared with everyone. On the right, each switch (old chats, a photo folder, calendar) moves its thing across the waterline, and memory comes in three amounts, with a warning tone for all of it. Your name and new chats are always shared and say so. The people list opens to show who is there and what each one shares, and a short list says what the assistant can and cannot do. Join leads to a summary and first questions you can ask; Not now empties the water. Both can be undone, and you can switch accounts first. On small screens the beach is a short strip of icons above the choices. Choose over auth-sign-in-showcase when the subject is consent after signing in, not credentials.',
  category: 'AI Chat - Join & Consent',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
