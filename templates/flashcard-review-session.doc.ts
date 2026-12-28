import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Flashcard Review Session',
  description:
    "Spaced-repetition session for Spanish words: a flipping card on a pile, four answers (Forgot, Hard, Good, Easy) labeled with when the word would come back, and a forgetting curve that draws past reviews, today's odds and what each answer would do. Grammar is color coded (el, la, verbs). Forgotten words return three cards later, a tick strip records every answer, undo restores the whole session, and the end screen lists first-try score, grade breakdown and next dates, with a practice run of only the hard ones. Three decks, either side first, keyboard shortcuts. Choose over quiz pages when items carry intervals and re-enter the queue.",
  category: 'Learning - Flashcard Review Session',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
