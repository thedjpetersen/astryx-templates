import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Compliance Training Tracker',
  description:
    'Compliance admin console for required courses: four selectable course tiles with completion rings that show done and overdue shares, a people list for the chosen course with days late and a three-step escalation track (reminder, manager, HR), and an end panel for the chosen person with the escalation ladder, the exact next message ready to send, and an engraved-style certificate preview that opens large and downloads. Each row button performs the next escalation step; recording a completion closes the ring and issues a certificate; search, Done view, bulk reminders and a downloadable audit file all work. Below 1240px the person panel opens as a drawer. Choose over automation-rule-builder when the job is chasing named people rather than editing rules; over logs-explorer when audit evidence is a completion list; over hr-i9-compliance when the requirement is a course, not a work-eligibility document.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Icon',
    'Layout',
    'MoreMenu',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
