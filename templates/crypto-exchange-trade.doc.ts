import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Exchange Trading View',
  description:
    'A trading terminal for one market, SOL-USD, where the chart, order book, and order ticket all read from the same live price. Three divided panes fill the screen: a drawn candlestick chart with volume and a 15m, 1h, 4h, or 1d SegmentedControl; an order book with depth bars that meet at the spread; and a buy or sell ticket. Typing an amount shades the book levels a market order would use up, and the average price and fee come from walking those levels. A limit price is a line on the chart that can be dragged, typed, or picked from the book, and open orders are lines too, which fill when the price reaches them. Open orders and past trades sit in tabs under the chart. On a phone it becomes one scrolling column. Choose over portfolio-holdings when the surface is a live market with an order book and order entry, not a brokerage account of owned positions.',
  category: 'Startup Showcase',
  componentsUsed: [
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
