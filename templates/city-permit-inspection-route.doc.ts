import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Permit Inspection Route',
  description:
    'One building inspector’s day on a full-bleed SVG parcel map: seven numbered stops joined by a street-following route, beside a stop list with drive times, promised hours and late warnings, and a stop panel with a hatched site plan and a pass or fail checklist. Moving a stop or fixing the order redraws the route and every later arrival. A failed check offers a one-tap reason and a day to come back; finishing marks the pin, the row and the header together.',
  category: 'Civic - Permit Inspection Route',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'IconButton', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
