import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Watch Page',
  description:
    'Watch page for on-demand video with a dark 16:9 stage and custom player controls: a seek bar split into chapters, a replay curve and picture preview on hover, comment marks, captions, speed, theater mode and full screen. The drawn video moves its camera at each chapter, so seeking from the bar, a chapter picture, the transcript or a timed comment changes the picture. A rail holds up next (opening a video plays it) and the transcript. Choose it over live-stream-viewer for recorded video with comments, and over browser-session-replay when the stage is something to watch rather than captured frames.',
  category: 'Media - Video Watch Page',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'Tab',
    'TabList',
    'Text',
    'TextArea',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
