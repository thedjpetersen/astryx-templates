import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Stream Viewer',
  description:
    'Live-stream viewing page: a dark stage with a drawn race, timing tower, speed dial and player controls, beside a real-time chat rail. A scripted clock drives overtakes, viewers, poll votes and chat lines. Viewers can vote, send emotes, start a reaction burst over the stage, clip the last 30 seconds, gift a subscription and pause chat by scrolling up. Theater mode hides the channel info; on small screens chat and race share tabs under the stage. Choose it over video-watch-page when the rail is live chat, and over messaging-shell when chat belongs to a live stage.',
  category: 'Media - Live Stream Viewer',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Popover',
    'Tab',
    'TabList',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
