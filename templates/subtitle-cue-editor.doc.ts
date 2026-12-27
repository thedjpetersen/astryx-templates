import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Subtitle Cue Editor',
  description:
    'Subtitle/caption editor for a one minute, three-language interview: a dark 16:9 SVG monitor renders the live captions (box or outline) over the shot at the playhead; a cue list edits the open cue in place with a caption TextArea, per-line 42-character rulers, a reading-speed gauge (17 comfortable, 20 limit), start/end timecode fields with 100 ms nudges, and split, merge and delete; a full-width timeline stacks shot thumbnails, draggable and trimmable cue blocks colored by speaker with overlap hatching, and a speaker-colored waveform. Overlap, speed, line length and line count are checked live, each with a one-click fix, plus Next problem, Fix all, undo and a real SRT/WebVTT export. Choose over transcript-annotator when the user edits timing and text of caption cues against a playhead, and over video-clip-timeline when the timeline is caption cues, not multi-track media.',
  category: 'Media - Subtitle Cue Editor',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
