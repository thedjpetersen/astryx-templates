import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Deck Review Comments',
  description:
    'Deck review: read a deck and talk about it at the exact spot you mean. A header with the deck, its open comments, who has approved, and Approve; a 188px rail of slides with open counts; a stage where each comment is a pin on the slide and the chosen one outlines what it is about; and a 376px panel of threads in slide order with Open, Resolved and All, replies, and Resolve or Reopen. Press C and click the slide to pin a new comment. Choose over slide-editor-canvas when the slides stay as they are and only the discussion changes; choose over slide-sorter when the work is talk, not order; choose over slide-presenter-view when nobody is on stage.',
  category: 'Slides - Deck Review',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
