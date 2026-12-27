import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Negotiation Diff & Turn History',
  description:
    'A negotiation view for a contract that two sides are passing back and forth. A strip at the top shows every round in the lane of the side that sent it and whose turn it is now; picking an earlier round compares it with the one before. The newest round lists each changed clause with our words beside theirs, tracked changes in the color of their author, their reason, and a small chart of how close the two numbers have come. Each change is answered by accepting theirs, keeping ours or writing a counter, which starts from a middle version. A change the other side did not mention is called out. Sending the next round unlocks when every change has an answer. Below 720px both sides’ edits appear in one column. Choose over diff-viewer when the comparison is negotiated prose with authors, not code; choose over doc-version-history when versions belong to two opposing sides; choose over ai-drafting-sidebar when the work is answering markup, not writing new language.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
