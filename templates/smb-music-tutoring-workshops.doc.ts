import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Music School, Tutoring & Workshops Website',
  description:
    'Website for a small music school that also tutors and runs craft workshops ("The Loud Room"). The first screen is a pegboard of eight drawn objects, from a guitar to a chalkboard: pressing one plays its sound in the browser and filters the week to its lessons. A six-day timetable narrows by age, five Saturday workshops hang as illustrated posters with seat counters, and one short form books the free trial lesson and the workshop seats together. Choose it for music schools, tutors, dance or art studios, or community classes with weekly lessons and one-off events.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'Icon', 'IconButton', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
