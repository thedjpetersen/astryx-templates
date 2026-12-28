import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Live Activity Widgets',
  description:
    'Three apps on one phone lock screen, driven by a single clock you can drag: Skillet (orange ramen delivery with a rider crossing an SVG street), Courtside (indigo live basketball score), and Tidepool (teal focus timer whose card fills with water). A 392px phone sits beside a 380px panel with a play button, a time Slider, and six moments you can jump to; every change moves the phone clock, the widgets, and the list together, and pausing the timer pushes its ending later. Switching to the home screen shows the same activity shrunk into the island, which opens when tapped. Widgets follow light and dark. On a phone the case disappears and the lock screen fills the width. Choose over dashboard-widget-grid when the subject is phone glance cards for things in progress, not a desktop grid of metrics.',
  category: 'Startup Showcase',
  componentsUsed: ['Icon', 'IconButton', 'SegmentedControl', 'SegmentedControlItem', 'Slider'],
} satisfies AstryxBlockTemplate;

export default template;
