import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Effects Panel',
  description:
    'NLE effects browser and stack: seventeen effects shown as live tiles that run on the selected clip, with search, kind filters and stars, where resting on a tile tries the effect in the monitor and a click adds it; a dark monitor that nests real SVG filters in stack order with a before/after wipe and bypass; a clip strip; a draggable effect stack with per-effect switches, parameter sliders and keyframe diamonds; and a keyframe bench with editable curves and playback. Choose over video-clip-timeline when the user shops for, orders and tunes effects on a single clip rather than arranging clips on timeline lanes.',
  category: 'Media - Effects Browser',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
    'Switch',
    'TextInput',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
