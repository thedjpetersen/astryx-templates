import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Habit Streak Tracker',
  description:
    'Daily habit check-in beside one habit in depth: rows with large pressable check buttons, this week as dots, and a flame with the streak count; then a flame that lights on check-in, a milestone bar, and a 53-week field of dots where any past day can be marked done, rest day, or missed. Best runs, best weekday, and every streak are derived from one status list, for daily habits and weekly targets alike, and All habits shades each day by how much was kept. Choose over a calendar when the surface is daily completion and streaks rather than events.',
  category: 'Lifestyle - Habit Streak Tracker',
  componentsUsed: [
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'Layout',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
