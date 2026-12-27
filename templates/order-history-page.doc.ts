import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Order History Page',
  description:
    'Two years of orders for one shopper at an art supply shop, as a list beside a paper-style receipt. A nineteen-month spending chart doubles as the date filter, with refunds hatched, and combines with status tabs and search; the total and counts follow. Each row shows drawn thumbnails, what was in it, its status, what was paid, and Buy again, which adds only what is still sold and says what is not. The receipt (docked on wide screens, a Drawer below 1100px) lists lines, tax, refunds and a barcode, saves as a text file, and runs a return: pick lines, see the refund, send it, and the order, chart and totals update. Choose over order-tracking when the subject is every order, not one parcel in motion; choose over transactions-ledger when rows are purchases to reorder or return.',
  category: 'Commerce - Order History Page',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
