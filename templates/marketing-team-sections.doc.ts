import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Team Section Showcase',
  description:
    'Four ways to introduce the fourteen people behind Nightlight, a phone line for new parents. Photo is a team picture you can point at, with two dashed outlines for open jobs; Portraits filters by team and asks everyone the same question; Hours turns each city into a house that moves through its own day, with a Slider that sets the time in Lisbon and puts the lights out as people go to bed; Names is a searchable list beside one large portrait. Faces are drawn from parts, every person opens a Dialog with next and previous, and a name left on an open job validates and then appears in the picture. Below 1200px the day runs top to bottom; below 640px the photo closes up to four across. Choose over careers-jobs-landing when the people lead and the openings follow, and over marketing-social-proof when the faces are your own.',
  category: 'Marketing - Team Section Showcase',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
