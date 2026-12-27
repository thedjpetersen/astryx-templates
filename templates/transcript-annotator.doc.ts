import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Transcript Annotator',
  description:
    "Labeling desk for finished agent sessions: a queue of sessions with a medal, cross, dash, or dashed-ring glyph for each label, the transcript in the middle, and a rubric on the right with a pinned save bar. Every step kind has its own renderer: request with an attachment, reply, command with output and exit state, file edit with a colored diff, a correction from the person, an expandable context summary, and an error. Pick golden, failure, or neutral and the reasons change to match; a failure also needs the exact step where it went wrong, marked in the transcript with M and linked back from the rubric. J and K walk the steps, number keys tick reasons, Cmd or Ctrl + Enter validates, saves, reveals the second reviewer's label, and opens the next unlabeled session. On phones the three labels sit in a bottom bar and the reasons open in a bottom sheet. Choose over browser-session-replay or sub-agent-monitor when a person is judging a finished session, and over ai-chat-tool-stream when the transcript is evidence to review rather than a live chat.",
  category: 'Tools - Eval Labeling',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
