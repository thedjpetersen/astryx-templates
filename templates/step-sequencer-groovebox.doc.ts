import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Step Sequencer Groovebox',
  description:
    'Pocket drum machine and synth you can really play, drawn as one piece of hardware. A dark screen where eight little shapes jump when their voice plays, five knobs (speed, swing, filter, echo, volume), a big play key, eight voices by sixteen steps, four patterns with a four-slot chain, three knobs for the chosen voice, and an octave of piano keys. All sound is made with Web Audio and scheduled on the audio clock, and the lights follow the same clock. Steps go off, on, loud; pressing a key changes the note of the step touched last; switching pattern while playing waits for the bar. Works from the keyboard, with undo and per-voice mute. On phones it shows eight steps at a time. Choose over drum-pad or metronome templates when the person writes a repeating pattern, and over timeline editors when the time is a fixed loop.',
  category: 'Creative - Step Sequencer Groovebox',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
