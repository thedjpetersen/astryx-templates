import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Story Progress Viewer',
  description:
    "Friends' daily stories with timed segments that advance on their own. Tap the start third to go back and the rest to go on, hold to pause and hide everything but the picture, swipe between friends, or use the arrow keys and Space. Phones turn between friends like a cube; wide screens show the previous and next friends beside the story and a friends rail with one ring arc per frame. Includes votable polls, a reply field that pauses the clock, quick reactions with a floating burst, unseen counts taken from the frames actually opened, and an end screen for watching again. Fourteen frames are drawn as inline SVG scenes. Choose over live-stream-viewer when the surface is timed, segmented story groups rather than one continuous stream.",
  category: 'Interaction - Story Progress Viewer',
  componentsUsed: [
    'Button',
    'Icon',
    'Kbd',
  ],
} satisfies AstryxPageTemplate;

export default template;
