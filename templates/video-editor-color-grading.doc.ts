import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Color Grading Suite',
  description:
    'Color grading suite for a five-shot documentary reel: a dark viewer that runs the grade as an SVG filter with an original/graded wipe, versions, a graded clip strip and a look browser previewing six looks on the current shot; a dock with three Lift, Gamma and Gain trackball wheels (puck, level jog and YRGB readouts) beside temperature, tint, contrast, pivot and saturation trims; and a scopes column with an RGB parade or luma waveform, a vectorscope with 75% targets and skin line, and a histogram with clipping percentages, all plotted from the graded pixels. Copy grades between clips, mark clips graded, undo. The only trackball-and-scopes surface: choose over video-clip-timeline when the user grades shots rather than arranges clips on lanes, and over video-watch-page when the surface is a finishing tool, not playback.',
  category: 'Media - Color Grading Suite',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
    'Toast',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
