import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Benefits Enrollment',
  description:
    'Employee open-enrollment wizard beside a live pay stub: a five-step rail (household, medical, dental and vision, savings, review), a subgrid plan comparison that prices the whole year (premiums plus care bills under a light, normal or surgery year), household checkboxes that move every premium between tiers, HSA/FSA and 401(k) sliders with an employer-match strip, and an end panel that recomputes take-home pay, taxes and the change from today on every choice. On small screens the stub folds into the bottom bar and opens as a sheet. Choose over hosted-checkout-flow when the person is comparing plans with recurring payroll cost instead of paying once; over marketing pricing pages when the choice feeds a personal calculation; over hr-onboarding-flow when the job is picking coverage, not finishing a new-hire checklist.',
  category: 'Workforce HR',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'CheckboxInput',
    'Heading',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
