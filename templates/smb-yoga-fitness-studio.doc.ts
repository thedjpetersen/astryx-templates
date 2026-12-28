import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Yoga & Fitness Studio Website',
  description:
    'Website for a boutique yoga, Pilates, and strength studio ("Net Loft", one twelve-mat room above a harbor). A full-width loft scene that turns into the evening class in dark mode, then a week timetable with day and style filters where every class is drawn as its twelve mats. Reserve takes the best open mat in one tap, and the floor plan beside the list lets a person move to another. A "how often do you come" slider picks the cheapest pass, and a chosen pass changes what each booking costs. Choose it for any small studio that sells spots in scheduled classes.',
  category: 'Small Business Sites',
  componentsUsed: ['BottomSheet', 'Button', 'Icon', 'SegmentedControl', 'Slider'],
} satisfies AstryxPageTemplate;

export default template;
