import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Timed Quiz Runner',
  description:
    'Timed 20-question practice exam (private pilot) with one question at a time, eight drawn figures, and three answer types: single choice, choose all that apply, and a number. A question grid shows answered, flagged and current questions and jumps anywhere; finishing lists unanswered questions first. Results keep the same page and add a score dial with the pass mark, right and wrong by subject, an only-missed filter, and the right answer and reason on every question. Check as I go gives the same review one question at a time. Choose over form-wizard when the flow is a graded, timed attempt with an answer key.',
  category: 'Learning - Timed Quiz Runner',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Switch',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
