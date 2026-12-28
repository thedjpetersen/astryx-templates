import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Auto Repair, Detailing & Bike Shop',
  description:
    'Website for an independent garage ("Second Gear") in racing blue and orange. Pick a sedan, SUV, EV, truck or bicycle and it rolls onto the drawn lift while every repair and detailing price updates for it. A sample inspection report marks the vehicle green, amber and red, shows a close-up of each part, and lets the customer say yes or no to each job. Finishes with a drop-off scheduler that offers a loaner car, an e-bike or a ride. Choose it for mechanics, tire shops, detailers, body shops and bike shops.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
