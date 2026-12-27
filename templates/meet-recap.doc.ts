import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Meeting Recap & Transcript',
  description:
    'Page for after a meeting: a written recap (summary, decisions, action items with owner, due date and check box) where every claim carries a time stamp that plays the line it came from; a recording player with a chaptered scrubber and slides per chapter; a searchable transcript that follows playback and turns any line into an action item; and speaker lanes that show who spoke when, with each share of the talking. All times and shares are worked out from one script. Choose over video-call-layout when the surface is the recording and summary afterward, and over podcast-episode-player when the reader needs decisions and tasks rather than listening.',
  category: 'Office - Meeting Recap',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Dialog',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
