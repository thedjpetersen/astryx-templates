import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Snap-Point Bottom Sheet Explorer',
  description:
    'Walking guide on a live street map with one draggable bottom sheet. The sheet rests at three heights, follows the finger 1:1, and settles with a spring that starts from the release speed, so a hard flick skips the middle height. Pulling down from the top of the scrolled list hands the same touch to the sheet, the grip is a keyboard slider (arrows, Home, End), and the map keeps its subject centered in the space the sheet leaves open on every frame. Search, category chips and saved places filter both the list and the pins; opening a place draws its route on the street grid, and Start walk steps through turn-by-turn directions. Walking times, turns and nearby places are all measured from the same grid. On a wide stage the sheet floats at the start edge. Choose it for place, stay or delivery explorers where the map stays the main surface.',
  category: 'Interaction - Snap-Point Bottom Sheet Explorer',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
