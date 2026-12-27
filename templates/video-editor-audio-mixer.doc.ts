import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Audio Mixer Console',
  description:
    'Audio mixer console for a documentary reel: eight channel strips grouped by Dialogue, Music, Effects and Ambience plus four bus strips, each with insert slots, an EQ or level thumbnail, a rotary pan or width knob, mute/solo, a tapered long-throw fader and a stereo dBFS meter with peak hold; a pinned master strip with integrated LUFS against the broadcast target and limiter gain reduction; a channel panel with a draggable three-band EQ curve, compressor curve, reverb send and bus routing; and a transport with the picture and a loudness overview. The mix is computed from fader, EQ, compression, pan, solo and routing, so meters answer while playing or paused. Choose over video-clip-timeline when the user balances channel and bus levels on faders rather than arranging clips, and over album-tracklist-player when the surface is a mixing console, not media playback.',
  category: 'Media - Audio Mixer Console',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'Selector',
    'Slider',
    'Switch',
    'Toast',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
