import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Food Truck & Street Catering',
  description:
    'Website for a food truck ("Calle Verde Tacos") whose first job is saying where it is parked. The headline is today’s corner. Pick another day and the headline, the hours, and a small truck on the city map all move there. Below it: a taco menu you narrow by how much heat you can take, aguas frescas, and a catering quote builder where guest count, tacos, hours, and extras update a running receipt while the meat on the spit grows with the party. Choose it for food trucks, pop-ups, and street caterers.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'CheckboxInput', 'DropdownMenu', 'Icon', 'SegmentedControl', 'Slider', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
