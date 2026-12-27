import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Document Comments & Review',
  description:
    'A document in review with its conversation in the margin. The text ("Launching Atlas to every field crew by September", with a rollout table) sits directly on the surface; margin cards line up with the words they are about, spread apart from the active card so nothing overlaps, and a hairline ties the active card to its line. Header: filter for all, comments, suggestions and resolved with live counts, previous and next (j and k), and Approve, which updates the sign-off list in the 236px rail next to an outline with open counts per section. Threads take replies with @mentions, reactions, resolve and reopen; suggestions show removed and added words inline and can be accepted, rejected or accepted together, with undo. Selecting words offers Comment and Suggest, and a suggestion is written into the text as you type. Below 980px the current item docks to the bottom edge, its thread opens in a BottomSheet and the table becomes a list. Choose over doc-suggestion-review when the comment threads in the margin are the main job rather than tracked changes by author; choose over deck-review-comments when the artifact is a text document, not slides.',
  category: 'Office - Doc Comments & Review',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
