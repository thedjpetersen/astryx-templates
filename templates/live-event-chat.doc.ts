import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Event Chat',
  description:
    "Live event page: an illustrated broadcast stage with captions, play, sound and a live viewer count, beside a moderated chat. Messages arrive on a script with host and moderator marks, a pinned message, per-message pin / reply / remove with undo, an 'N new' button when you scroll up, and a slow mode that holds your next message behind a draining ring on the send button. Reactions float up over the picture. Under the stage sit a question queue ranked by votes with the one being answered on top, and a live poll whose shares keep moving. Below 1080px the picture stays on top and Chat, Questions and Poll become tabs. Choose over live-stream-viewer when the audience (chat, questions, poll, moderation) is the product; choose over messaging-shell when the surface is one event, not a workspace of channels.",
  category: 'Social - Live Event Chat',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Tab',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
