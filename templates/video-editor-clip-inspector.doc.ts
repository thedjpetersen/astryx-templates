import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Clip Inspector',
  description:
    "NLE clip inspector: a clip list grouped by track, a dark program monitor with direct-manipulation handles (drag to move with center snapping, corners to scale, a turn handle, crop edges, safe-area guides) that composites over the track below with real blend modes, and Video, Speed and Audio tabs whose scrubbable number fields and sliders are the same values. A bench under the monitor follows the tab: source trim over a filmstrip, a time map showing how source slices land in the cut, or a gain-aware waveform with clipping and fades. Speed has a draggable ramp curve with presets. Copy and paste settings between clips, reset by group, undo. Choose over video-clip-timeline when the user tunes one selected clip's transform, speed or audio rather than arranging clips on lanes.",
  category: 'Media - Clip Inspector',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'NumberInput',
    'Selector',
    'Slider',
    'Switch',
    'TabList',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
