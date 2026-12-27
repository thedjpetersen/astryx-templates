import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Meeting Pre-call Lobby',
  description:
    'Video meeting lobby shown before joining: a drawn webcam self-view with mirror, brightness and eight backgrounds (two blur strengths, five scenes), mute and camera buttons, and a mic ring that follows your voice; microphone, speaker and camera pickers with a live waveform, a verdict on how you sound, noise removal, and a speaker test that moves to the next device if you heard nothing; and a join column with the people already there, a live tile of how others see you, Join, Present, phone sound, the agenda and the link. Joining goes into a small call with the same setup. Choose over video-call-layout when the surface is the device check before the call, not the call itself.',
  category: 'Office - Meeting Pre-call Lobby',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Selector',
    'Spinner',
    'Switch',
    'Text',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
