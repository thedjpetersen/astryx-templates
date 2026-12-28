import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Roadmap Gantt',
  description:
    'A year of work by team on a timeline you change by dragging. Bars move and stretch in whole weeks with the pointer or arrow keys, with undo. Solid fill is finished work and a hatched gap shows how far behind it is; diamonds are milestones; arrows are dependencies and turn red when work starts before what it waits for, with one button that moves it to the first free Monday. Quarters stick to the top and names to the left, with year, half and quarter zoom, folding teams and a docked panel for dates, progress and links. Choose over timeline when work spans date ranges on team lanes, and over calendar-month-grid when the horizon is quarters.',
  category: 'Planning - Roadmap Gantt',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'Slider',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
