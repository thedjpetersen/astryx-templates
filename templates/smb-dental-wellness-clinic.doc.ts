import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Dental & Wellness Clinic Website',
  description:
    'Website for a small dental practice ("Juniper Dental", three dentists on a corner) that answers the money question first. A drawn corner clinic whose windows light up in dark mode, an insurance lookup that rewrites all six treatment prices to the patient\'s share, and a tappable map of the mouth that feeds a new-patient booking form with dentist, day, open times, and short intake questions. Ends with a plain confirmation of what to bring. Choose it for dental, chiropractic, therapy, or other private practices that book by appointment and take insurance.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'CheckboxInput', 'Icon', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
