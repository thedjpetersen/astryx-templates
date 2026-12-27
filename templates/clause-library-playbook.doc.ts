import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Clause Library & Playbook',
  description:
    'A clause library and negotiation playbook working on a live draft. Each clause is a ladder: what the firm asks for, two fallbacks, and the point where it leaves, with the number of past deals that ended on each step. The other side’s wording is pinned to the ladder where it falls. Opening a step shows its text with what it gives away from the step above marked, and one click puts it into the draft at the right as a redline. The last fallback needs a partner, so the draft cannot be sent while one is waiting. The library also offers clauses the draft leaves out. Below 1240px the draft moves under the ladder, and below 880px the library becomes a selector. Choose over contract-diff-negotiation when the firm’s own positions are the anchor, not the rounds of markup; choose over ai-drafting-sidebar when the user moves clause by clause through standards instead of reading a contract; choose over table-index-detail when fallback order and approvals drive the page.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
