import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Attribution Sankey with What-If',
  description:
    "Marketing-attribution explorable: a hand-built SVG Sankey carries weekly visits from six channels through four entry pages to four outcomes, and moving any channel's budget re-flows it live. One channel x entry x outcome model drives everything, so tracing a node or ribbon paints the exact slice of every other ribbon that belongs to it (by default, the visits that end in a purchase). A docked budget panel has a slider per channel with what the next $1k would buy, a fixed-total lock that rebalances the others, and a button that finds the best split; the response-curve small multiples below set the same budgets by dragging their dots. Headline numbers show purchases, cost, and revenue against the current plan. On phones the node labels move onto the ribbons and nothing pans. Choose over activation-funnel-analytics when the story is proportional flow between channels and outcomes with scenarios to try, not stage-by-stage drop-off.",
  category: 'Explorables - Attribution Sankey',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
