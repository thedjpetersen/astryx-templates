import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Call Workspace',
  description:
    "Video call for eight people that rearranges itself between Gallery, Speaker and Screen. One layout function turns the stage size into a rectangle per tile, so tiles glide between arrangements instead of being rebuilt. Participants are illustrated portraits in their own rooms; whoever talks gets a ring that follows their loudness, a moving mouth, captions, and the big tile in Speaker. Click a tile to pin it, open the shared floor plan and click to point at it, raise a hand, react, mute, turn the camera off, stop sharing, or leave and join again. A side panel lists people with a hand queue and host mute, or the call's chat; below 1100px it becomes a drawer. Choose over live-stream-viewer when every tile is a peer, and over messaging-shell when chat is one part of a call.",
  category: 'Social - Video Call Workspace',
  componentsUsed: [
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
