import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Comment Thread Popover',
  description:
    'Comment threads pinned to a pannable design canvas. Pins keep their size at every zoom and can be dragged; the open thread hangs off its pin, flips to the side with room, and holds replies, @mention autocomplete, reactions, resolve and reopen, and stepping between comments. A list beside the canvas filters open and resolved, and pressing C drops a new pin with an empty composer. On phones the thread docks to the bottom edge and the list moves to a sheet. Choose over doc-comments-review when comments anchor to a point on a canvas rather than to a sentence in a document; choose over messaging-shell when threads belong to a place, not a channel.',
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'BottomSheet',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'ToastViewport',
  ],
} satisfies AstryxBlockTemplate;

export default template;
