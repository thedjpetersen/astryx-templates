import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pet Grooming & Care Salon',
  description:
    'Playful website for a neighborhood dog groomer ("The Wet Dog"). The top of the page is the price estimator: slide the weight, pick a coat, and the dog in the bathtub grows, changes breed and shakes when pressed. Packages hang as towels on a washing line, a customer form covers vaccinations, allergies and worries, Saturday slots are little tubs that respect the dog’s size, and every booking makes a badge sized for WhatsApp, Instagram or Facebook that can be saved as a file. Choose it for groomers, dog walkers, daycares and mobile vets.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'CheckboxInput', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'Slider', 'TextInput', 'ToggleButton'],
} satisfies AstryxPageTemplate;

export default template;
