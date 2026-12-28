import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hair Salon & Barbershop',
  description:
    'Website for a five-chair salon and barbershop ("Third Chair") where the drawn shop floor is the staff directory: press a chair and its lamp comes on, that person’s specialties appear, and the price list and booking board move to them. Includes a price list by stylist level with durations, a chair-by-time board that blocks out as many slots as the service needs, and a booking confirmation. Choose it for salons, barbers, nail or brow studios, and any shop where customers book a person as well as a service.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'Selector', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
