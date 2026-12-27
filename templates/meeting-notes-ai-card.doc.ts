import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'AI Meeting Notes Card',
  description:
    'AI notes for one meeting on a single card. The recording is a map with one lane per speaker, talk time derived from the transcript, and a caption line; every highlight, decision and to-do carries a time that plays and marks the stretch it came from. Where the notes are unsure they offer the two readings they may have heard. To-dos have editable text and owners and turn into tasks one at a time or together, and sharing says what still needs a check. Choose over meet-recap when the deliverable is the compact notes card rather than a full recap page with a player and transcript pane.',
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'ToastViewport',
  ],
} satisfies AstryxBlockTemplate;

export default template;
