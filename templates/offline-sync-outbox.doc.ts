import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Offline Sync Outbox',
  description:
    "Field inspection app that keeps working without a signal. A wire across the top draws the phone, the server, and every unsent change at the place it has reached, with the line cut, dashed, or solid as the signal goes from none to weak to good. The outbox below sends one change at a time: photos back off and count down on a weak signal, later edits to a record wait behind a stuck one, a closed record refuses the change with a reopen action, and a field changed by both people opens an inline resolver with word-level diffs and a yours, theirs, or both choice per field. The docked inspection form feeds the same queue, merges edits that have not left yet, and says what the server still has. On phones the outbox and the inspections share one column behind a switch. Choose when the subject is unsent local changes and how each one resolves, not a server-side job queue.",
  category: 'Tools - Offline Sync Outbox',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextArea',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
