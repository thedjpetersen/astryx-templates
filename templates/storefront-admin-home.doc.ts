import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Storefront Admin Home',
  description:
    "How the day is going for a shop owner, and the orders they still have to send, for Fernway Goods in Carthill green. A 224px nav (a bar at the bottom on a phone) leads to three views on one large sheet. Home opens with the answer, 'You're 20% ahead of last Tuesday', then four numbers (sales, orders, visits, visits that buy) that switch a live chart of today against last Tuesday; the chart reads out any hour by pointer or arrow keys. Below are the orders to send, which move from pack to label to carrier, the steps from visit to sale, and the two products about to run out with a one-tap reorder. Orders and Products are full lists with search, and all three views share the same data, so sending an order changes the count in the nav. Every total is added up from the same hourly figures (28 orders over 1,142 visits is 2.45%). Choose over dashboard-tabbed when the surface is a merchant's working home, not an analytics dashboard; choose over order-history-page when the user is the seller packing orders, not a buyer looking back; choose over it-inventory-orders when stock and orders belong to a store, not to corporate IT.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
