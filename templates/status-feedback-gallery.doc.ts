import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Status & Feedback Gallery',
  description:
    'Status and feedback gallery built around one photo-upload screen that can be run or stepped through six states: nothing yet, opening, working, some failed, stopped and finished. A selector decides how the run ends, and retry and carry-on really finish the job. Beside it, each state names its Astryx parts and when to use them. Below: dismissable alerts that can be brought back, progress shown as a bar, ring, film strip, Stepper and Spinners from one slider that also fills the photos above, four Pagination variants on one page number, and field messages and toasts. Choose over notification-center when the subject is page-state patterns.',
  category: 'UI Kit - Status & Feedback Gallery',
  componentsUsed: [
    'Banner',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Pagination',
    'ProgressBar',
    'Selector',
    'Skeleton',
    'Slider',
    'Spinner',
    'Step',
    'Stepper',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
