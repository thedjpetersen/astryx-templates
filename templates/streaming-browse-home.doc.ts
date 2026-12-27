import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Streaming Browse Home',
  description:
    'Browse home for a film and series service. A cinematic billboard cycles between featured titles, above shelves for continue watching, a ranked top 10, new releases and recommendations. Every title is one wide drawn scene, cropped as poster, still and billboard. Titles open a details dialog with episodes, play in a full-screen player that writes back to continue watching, and can be saved to a list; tabs and search open a poster grid with genre filters. Choose it over video-watch-page when nothing is playing yet, and over product-list when the rows are poster shelves.',
  category: 'Media - Streaming Browse Home',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'EmptyState',
    'Icon',
    'IconButton',
    'MoreMenu',
    'Tab',
    'TabList',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
