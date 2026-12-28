import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Trip Itinerary Planner',
  description:
    'A five-day city plan as a timed list beside a hand-drawn SVG map. Each day lists numbered stops with the walk, tram, metro, or ferry between them; dragging or moving a stop, changing how long to stay, or starting later recalculates every leg and arrival and flags places reached after closing. The map frames the chosen day with a smooth zoom, draws walks as dots and rides as a tram-yellow line, and shows saved places that add themselves where they cost the least travel. A shorter order is offered when one exists. Choose over a calendar when place and travel time decide the day.',
  category: 'Lifestyle - Trip Itinerary Planner',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
