import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Doc Suggestions & Comments',
  description:
    "Collaborative document review for a text draft with several people's edits in it. The paper shows every suggestion as an inline word-level diff in that reviewer's ink, and a margin card for each change or comment sits level with the words it is about, pushing its neighbours aside when it opens. Accept or reject one at a time (A / R, J / K to move), accept everything, or pick a reviewer and accept only theirs; every decision can be undone one step at a time. A Changes / Original / Final switch reads the draft without marks, an outline counts what is left per section, and comment threads take replies and resolve. Below 1080px the margin becomes a docked reviewer with next and previous. Choose over deck-review-comments when the artifact is a text document with tracked changes, not slides with positional markers; choose over diff-viewer when edits are prose settled one at a time, not code hunks.",
  category: 'Social - Doc Suggestions & Comments',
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
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
