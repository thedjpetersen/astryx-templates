import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Workout Session Logger',
  description:
    'A lifting session in progress: one open exercise with a large set table for pounds and reps, last time’s numbers one tap away, a drawn barbell loaded with the plates for the next set, and the other exercises as one-line summaries. Checking a set starts that exercise’s rest countdown in a pinned timer, marks a new best from the estimated one-rep max, and fills in a front and back muscle map with working sets for today or the week. Finishing swaps the log for a summary with a way back. Choose over an editable table when the surface is one timed session, not a history of workouts.',
  category: 'Lifestyle - Live Workout Session Logger',
  componentsUsed: [
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'Layout',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
  ],
} satisfies AstryxPageTemplate;

export default template;
