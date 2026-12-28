import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Multiplayer Whiteboard Replay',
  description:
    'Twenty-four minutes of four people planning a roof garden on one board, played back in under one. Lines draw themselves, notes type themselves, a garden bed is dragged out of the shade, hearts land, and four named cursors do all of it. The dock has a big play key, the session clock, speed, and one lane per person showing when each was busy; drag anywhere across the lanes and the board un-draws or re-draws to that moment. Press a person and the camera follows their hand, or drag and zoom the board yourself. Say something at a moment and it becomes a pin on the board and a dot in your own lane. Everything, cursors included, is worked out from one list of things people did, so any time can be shown at once. On phones it opens following the busiest person. Choose over browser-session-replay when the story is several people on one spatial board, and over brainstorm-whiteboard when the board is being watched rather than edited.',
  category: 'Collaboration - Multiplayer Whiteboard Replay',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
