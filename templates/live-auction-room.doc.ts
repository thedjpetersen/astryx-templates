import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Auction Room',
  description:
    'A seat in an evening art auction, with a paddle. One half is the saleroom: the lot hung in a gilt frame or stood on a plinth, its wall label, and the backs of everyone’s heads, where whoever holds the highest bid has their numbered paddle in the air. The other half is bidding: a gavel ring that drains through going once and going twice to the hammer, the price in large type, one big bid button, three jump bids, the total with the house fee, a limit the house will bid up to for you, and every bid so far. The auction really runs: other bidders answer after a wait until the price passes what they can pay, any bid refills the ring, and you can win or lose. Five drawn lots move through the evening, and you can look at the ones to come and leave a limit early. On phones the room becomes a stage above the bidding. Choose over live-event-chat or live-stream-viewer when the live thing is a price people fight over, and over storefront templates when the price is not fixed.',
  category: 'Collaboration - Live Auction Room',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
  ],
} satisfies AstryxPageTemplate;

export default template;
