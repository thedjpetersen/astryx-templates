import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Discovery Review Queue',
  description:
    'A document review queue for a lawsuit. The reviewer decides whether each document answers the request, whether it is privileged, what it is about, and which lines are blacked out, and one sentence always says what will happen to it: sent whole, sent with redactions, withheld, or not responsive. Lines that matter are highlighted with a reason. Every decision has a key (R, N, P, W, X, J, K, Enter), similar documents can be selected and coded together, and the As sent view shows the page the other side gets with redacted words removed from it. A bar per document in the header is colored by outcome. The queue moves into a drawer below 1180px and coding into a bottom sheet below 820px. Choose over expense-approval-queue when each item needs several answers and redactions, not one approval; choose over legal-doc-review-analysis when the job is volume, one decision at a time; choose over doc-comments-review when highlights explain a decision and are not a conversation.',
  category: 'Legal AI',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'CheckboxInput',
    'Drawer',
    'DrawerHeader',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
