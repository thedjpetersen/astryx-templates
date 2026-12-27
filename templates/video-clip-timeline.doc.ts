import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Clip Timeline Editor',
  description:
    'NLE-style editor for a 38 second launch film: a media bin, a program monitor that composites the clip, title, fades, opacity and scale at the playhead (16:9, 1:1 or 9:16) with a live sound meter, and a clip settings panel; the defining region is a four-track timeline (titles, filmstrip video, voice and music waveforms) on one pixels-per-frame scale with move, edge trim, blade, split at playhead, ripple delete, snapping, zoom, mute/hide and lock. Clips never overlap, trims stop at the source length, speed changes length, and everything undoes. On phones clip settings and media open in bottom sheets. The only multi-track editing surface: choose over subtitle-cue-editor when clips live on lanes, and over browser-session-replay when the user arranges media rather than replays captured frames.',
  category: 'Media - Clip Timeline Editor',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
    'Toast',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
