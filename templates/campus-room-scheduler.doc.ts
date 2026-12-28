import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Campus Room Scheduler',
  description:
    'Fall rooms by building and hour for one weekday, with filters for size, screen, camera, lab benches and step-free access. Choosing an unplaced class puts an offer in every room at its hour, with spare seats, the best fit in gold or the reason it can’t go there, checked across every day it meets. Booking, taking out and changing the start recheck clashes, with undo. Phones get a list of rooms that fit.',
  category: 'Education - Campus Room Scheduler',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'IconButton', 'SegmentedControl', 'Selector', 'EmptyState', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
