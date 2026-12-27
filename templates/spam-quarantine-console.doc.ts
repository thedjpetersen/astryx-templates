import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Spam Quarantine Console',
  description:
    "Mail-admin quarantine review console: a header switches between Held, Released and Removed queues with live counts; a filter bar pairs a search field and High / Medium / Low risk pills with a clickable score histogram (both set one score range). The queue is a custom grid of 56px rows: checkbox, colored score with meter, sender and domain, subject with its main reasons, SPF / DKIM / DMARC glyphs, received time. A 440px end LayoutPanel explains the open message: a score waterfall where each rule starts where the last one stopped and the hold line runs through every row, a domain comparison that marks the swapped letters, the three sender checks, the message with where its link really goes, and an 8-week sender history. Release, Block domain and Delete all undo from a Toast; releasing a high-risk message and deleting ask first in an AlertDialog. Checking rows shows a floating bulk bar; J/K/X/R/B/D work from the keyboard. Choose over table-bulk-actions when the table is a security review queue whose detail panel explains a SCORE and whose actions are release/block verdicts; choose over table-split-pane when the panel exists to justify a verdict rather than hold a permanent record; choose over inbox or messaging-shell because the operator is an admin judging other people's mail, not reading their own.",
  category: 'Mail - Quarantine Review',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
