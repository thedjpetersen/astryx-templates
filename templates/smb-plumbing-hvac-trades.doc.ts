import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Plumbing, HVAC & Electrical Trades',
  description:
    'High-visibility website for a plumbing, heating and electrical company ("Yellow Van") that opens by asking what broke. A drawn cutaway house shows the pipes, ducts and wires: press the trouble spot to see a flat price, how long it takes, and what to turn off while you wait. Includes a 24-hour emergency strip, a flat-rate price list by trade, a service-area ZIP checker tied to a map, and a sheet that books a same-day technician and arrival window. Choose it for plumbers, electricians, HVAC firms, locksmiths and appliance repair.',
  category: 'Small Business Sites',
  componentsUsed: ['BottomSheet', 'Button', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'Selector', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
