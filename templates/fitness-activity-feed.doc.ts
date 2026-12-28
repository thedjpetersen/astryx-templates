import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fitness Activity Feed',
  description:
    "A running and cycling club's week, told as routes you can trace, for an app called Cadence Club. Three columns: your week (miles against a goal, one bar per day), the feed, and the club's shared climb drawn as a mountain with a flag at how far they are. Each activity has its totals, an SVG map, and a chart of the climb or the pace of each mile, all computed from one set of route samples. Moving along the chart moves a dot along the map; choosing a mile thickens that stretch of road. Giving kudos, commenting, following, and filtering by you, runs, or rides all work, and adding an activity from a Dialog updates your week. Athletes have small drawn portraits. On a phone it is one column. Choose over workout-session-logger when the surface is a social feed of finished activities, not one session being logged; over habit-streak-tracker when the content is routes and club goals, not daily check-offs.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
