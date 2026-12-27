import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Payout Statements',
  description:
    'Marketplace payouts for a seller: a headline that says what arrives and when, a history chart of kept money against fees that doubles as navigation, a ledger with status glyphs, and bank accounts. The docked statement shows a settlement rail (closed, sent, at the bank, paid), a sales-to-payout fee waterfall whose rows open to their detail, and a CSV download built from the same numbers. A payout the bank sent back can be sent again to another account. Below 1120px the statement opens in a Drawer.',
  category: 'Finance - Payout Statements',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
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
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
