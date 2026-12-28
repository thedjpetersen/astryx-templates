import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Music Discovery Home',
  description:
    'Home screen for the fictional music service Wavelength (magenta accent) where you pick music by pointing at a mood. Twenty SVG album covers sit on a map from quiet to loud and from new to old favorites; dragging a lens across it rebuilds a six-song mix beside the map, with its own name, length, Play, and Save. Search dims the map to what matches. Below are shelves of saved mixes and new albums; an 84px player has previous, play, next, a scrubber, like, and volume, and moves on to the next song by itself. On a phone the mix sits under the map, shelves scroll sideways, and the player shrinks to play and next. Choose over streaming-browse-home when the surface is music with a persistent player rather than video posters, and over album-tracklist-player when people are exploring across artists, not playing one album.',
  category: 'Startup Showcase',
  componentsUsed: ['Avatar', 'Button', 'Icon', 'IconButton', 'Slider', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
