import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Conference Landing',
  description:
    'Landing page for a two-day, three-room conference ("Interface 2026", in a Lisbon tram depot) whose programme is a tram map: each room is a line, each talk is a stop, and pressing a stop redraws your own black route through it while a little tram drives there. The stop you are at fills a full-width band in its line color with a drawn speaker, all 27 speaker names jump to their stop, and the ticket prints the same route with your name on it and gets punched when you pay. A hill profile compares walking and tram times from five parts of the city. Choose it over saas-landing-page when the surface is an event with dates, parallel sessions, tickets, and a venue.',
  category: 'Marketing - Conference Landing',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
