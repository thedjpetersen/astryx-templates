import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Scheduled Jobs Manager',
  description:
    'Cron job manager where the list is the timeline: each job row carries a lane on a shared 36 hour axis with past runs left of the now line and upcoming runs to the right, plus next-run copy and an on/off Switch. State chips filter by active, failing, or paused. The docked inspector (Drawer on small screens) edits the cron expression with a live five-field breakdown, plain-English schedule, and computed next runs, shows a 30-run heartbeat bar, and offers Run now, a failure Banner with a fix, an autosaving instructions editor, and a word-level version diff with restore. Choose over form-inline-edit when rows are recurring jobs with health and schedule semantics, and over settings-secrets-env when the objects run on a clock rather than store values.',
  category: 'Settings - Scheduled Jobs',
  componentsUsed: [
    'AlertDialog',
    'Avatar',
    'Banner',
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Spinner',
    'Switch',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
