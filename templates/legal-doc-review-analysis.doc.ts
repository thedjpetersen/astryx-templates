import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Contract Review & Risk Analysis',
  description:
    'Contract review matrix for a legal team: eight vendor contracts as rows, six negotiated terms as columns, and cell color showing how far each contract sits from the firm playbook. Column headers carry the playbook position and a strip of every contract’s risk; uncertain readings carry a dashed question mark. A 408px panel compares their term with ours, quotes the clause, and builds the redline, which can be used, declined, undone, and collected in a redline list or exported as CSV. Arrow keys move through the grid; phones get one row per contract with a six-square heat strip. Choose over risk-flag-annotations when many contracts are compared on the same terms, not one page annotated in place; choose over contract-diff-negotiation when the comparison is against a playbook, not between two versions; choose over table-comparison when cells carry risk and lead to a clause.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
