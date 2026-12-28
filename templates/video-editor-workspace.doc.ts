import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'NLE Editing Workspace',
  description:
    "Complete editing room for reel 2 of the documentary 'Harbor Light': a footage and titles library, a viewer that switches between the composited reel and a single clip with its own in and out points, a clip inspector (speed, scale, position, opacity, exposure, warmth, saturation, volume, fades, title text), and a five-lane timeline (titles, filmstrip picture, dialog, sound and music waveforms). The picture lane is magnetic: shots reorder and trim without leaving gaps, and the titles, dialog and sound pinned to a shot travel with it. Blade, split at playhead, insert at playhead, markers, solo and mute with live level meters, safe areas, J K L shuttle, zoom and undo all work. On phones the library and inspector open in bottom sheets. The full workspace: choose over video-clip-timeline when the brief needs a source viewer, gap-free story editing and per-lane mixing, and over subtitle-cue-editor when clips live on lanes instead of caption rows.",
  category: 'Media - NLE Editing Workspace',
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
