import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Video Editor Project Browser',
  description:
    'Front door of an editing suite: the open project as a large band (illustrated poster over its real multi-lane timeline strip, its reels with small strips, team and Open reel) above a wall of project cards, each with a poster and a timeline strip that scrubs under the pointer. A rail filters by stage with live counts and shows an edit-drive meter split by project, and archiving a project frees its space there with undo. Search covers projects, reels and people, with sorting by last edit, name or size. New project opens a dialog with a name check, four frame formats, cover choices and a live preview in the chosen shape, then adds a card that opens empty. On phones everything stacks to one column. Choose over video-editor-media-bin when the user picks which project to open rather than browsing media inside one, and over video-editor-workspace when nothing is on a timeline yet.',
  category: 'Media - Project Browser',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
