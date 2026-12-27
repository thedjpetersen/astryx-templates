import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Export Queue',
  description:
    "Export and render queue for an NLE ('Harbor Light', Reel 2). Six custom preset tiles (YouTube 4K, Client review, Vertical, Archive master, Festival print, Sound only) sit beside a dark monitor that shows what the file will hold: vertical and square sizes crop the picture, captions and timecode appear on it, and a sound-only file shows the mix. A filmstrip range control with draggable in and out grips trims the export. The settings column pairs format, size, frame rate and bitrate with a plain-language quality readout, then a file estimate worked out from the real bitrates and range, checked against drive space already promised to the queue and per-file limits. Below, a render queue advances one file at a time at each codec's speed with pause, render next, retry, cancel and clear. On phones, New export and Queue become two views with the estimate pinned. Choose over video-clip-timeline when the user configures and monitors renders rather than arranging clips.",
  category: 'Media - Export Render Queue',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
