import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Employee Self-Service Home',
  description:
    'Morning home page for one employee: an illustrated dawn banner with a greeting, days to payday and to the next week off, and four shortcuts (time off, 401(k), thanks, referral) that each open a working form. Below, to-dos finish in place (type a name to sign the handbook, answer the last training question, send a welcome note) beside a torn-edge paystub that shows take-home, taxes, savings and health as one ribbon with every line on request and a hide switch. The days ahead are the time-off form: a five-week weekday grid with paydays, due dates, holidays and approved leave where tapping a first and last day updates the balance and says who else is out. Choose it for the whole employee hub; choose fin-paystub-detail for full pay statements and hr-leave-policies for the policy side.',
  category: 'Workforce Platform',
  componentsUsed: ['Avatar', 'Button', 'Dialog', 'DialogHeader', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'Selector', 'Slider', 'TextArea', 'TextInput', 'Toast'],
} satisfies AstryxPageTemplate;

export default template;
