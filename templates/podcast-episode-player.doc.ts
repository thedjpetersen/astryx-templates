import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Podcast Episode Player',
  description:
    'Podcast listening page where the transcript is the main surface. Words light up as they are spoken, and one playhead drives the transcript, the chapter list, the waveform scrubber and the player. Search the transcript, save a line as a moment that is pinned on the waveform, change speed or set a sleep timer. The episode column (cover, chapters, notes, saved) sits beside the transcript and folds into tabs on small screens. Choose it over transcript-annotator when people listen along instead of labeling, and over album-tracklist-player when there is one long recording with chapters.',
  category: 'Media - Podcast Episode Player',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'IconButton',
    'Slider',
    'Tab',
    'TabList',
    'Text',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
