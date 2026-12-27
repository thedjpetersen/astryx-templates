import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'AI Drafting Sidebar',
  description:
    'An AI drafting sidebar beside a live contract. Clicking a section shows the firm’s preferred and fallback wording as a word-level redline computed from the two texts, with one sentence on why and the playbook or past deal it came from. Insert writes it into the contract as tracked changes, and every change can be undone from the sidebar or the change list. Typed instructions such as “replace x with y”, “remove x” and “add x” edit the draft for real. A section with an open edit from the other side cannot be redrafted until that edit is accepted or refused. Below 1080px the contract fills the page and the draft opens in a bottom sheet. Choose over contract-diff-negotiation when one side is drafting with help, not answering the other side’s markup; choose over clause-library-playbook when the document is the anchor and the playbook is only a source; choose over doc-comments-review when the margin holds drafts to insert, not a conversation between people.',
  category: 'Legal AI',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxBlockTemplate;

export default template;
