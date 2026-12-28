import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Transcript-Linked Podcast Splicer',
  description:
    'Edit a podcast by editing its words. Drag across the transcript to select words and a small toolbar over them offers Cut with the seconds it saves; the words are struck out, the waveform underneath closes up around a splice mark, and the running time, chapter times, and whole-episode strip all drop to match. Ums, long pauses, and words said twice are underlined and can each be cut in one press from a 312px panel that also lists chapters and every cut, ready to put back. The sound runs word by word under a fixed playhead, colored by speaker, and playing makes a soft murmur for each word so a cut can be heard. Full keyboard editing with undo. Choose over podcast-episode-player when the words are being edited, not followed along; choose over transcript-annotator when cutting changes the length of the recording.',
  category: 'Creative - Transcript-Linked Podcast Splicer',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
