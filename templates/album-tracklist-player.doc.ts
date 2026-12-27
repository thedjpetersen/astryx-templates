import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Album Tracklist Player',
  description:
    'Album page with music that keeps playing. A hero with cover art tints the page, the track list is grouped by side with a level meter on the playing row, and a dark now playing panel shows time-synced lyrics or an editable queue. The player bar has shuffle, repeat, scrubbing and volume; on phones it becomes a mini player that opens full screen. Songs, lyrics and queue all follow one player state. Choose it over podcast-episode-player when the unit is a list of songs.',
  category: 'Media - Album Tracklist',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'MoreMenu',
    'Slider',
    'Tab',
    'TabList',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
