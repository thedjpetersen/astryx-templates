import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Team Scheduler',
  description:
    "Cross-timezone meeting finder: one row per person on that person's own clock, with working hours, early or late edges, nights, busy and maybe-busy blocks, so a vertical band is one moment for everyone. Tinted columns mark when every required person can make it, a histogram counts who is available at each start time, and a day strip compares the week. Press, drag or arrow the band to place the meeting; star people as required or optional, change the length or the reference city, and the windows and the ranked 'Best this week' list recompute. The panel lists each person's local time and fit, then sends or moves the invitation. The timeline pans sideways with pinned names on phones. Choose over a week-grid calendar when the decision variable is which hour works for these people, not which day.",
  category: 'Calendar - Team Scheduler',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'ToastViewport',
    'Tooltip',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
