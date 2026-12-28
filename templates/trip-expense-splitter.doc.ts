import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Group Trip Expense Splitter',
  description:
    'Shared costs for five friends on a hut-to-hut trip: a ledger grouped by day and read as any one person, with who lent and who owes on every row, and an editor that opens inside the list to split equally, by shares, or by exact amounts in euros or dollars. The settle-up panel stays in view and recalculates as you type, drawing the fewest payments that clear every balance as weighted arrows, with a switch to the separate debts they replace. Marking a payment as paid moves everyone toward even. Choose over a budget or transactions ledger when the question is who owes whom.',
  category: 'Lifestyle - Group Trip Expense Splitter',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'NumberInput',
    'SegmentedControl',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
