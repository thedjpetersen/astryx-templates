import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hardware Orders & Logistics',
  description:
    'IT hardware stock and purchase orders. The shelf is drawn box by box: solid boxes are in stock, dashed boxes are on the way, and a stepped line marks how many the month needs, so shortages show at a glance with a button for the exact number to order. Orders sit beside a route picture for the chosen one, planes arc, ships bob, trucks go straight, with stops, dates, a customs hold you can clear, and a count-in step that reports missing units and fills the shelf. New orders show what they leave in the budget. Choose over it-device-inventory when the job is buying and receiving hardware rather than managing deployed devices; choose over order-tracking when many company shipments feed stock levels instead of one shopper’s parcel.',
  category: 'Workforce IT',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
