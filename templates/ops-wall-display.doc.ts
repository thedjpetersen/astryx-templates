import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'NOC Wall Display',
  description:
    'The big screen at the end of an operations room, made to be read from thirty feet. One huge sentence says how things are and turns yellow or red with the worst problem, with minutes elapsed and a button to say you have it. Under it, four giant numbers with their last hour against last week, a grid of seven services in six cities where only trouble has color, what happened with times, a ticker you can hold, and the wall clock. The bar at the bottom is the last hour, one stripe a minute, colored by how bad it was: drag it to look back and every number, square and sentence follows, then go back to live. Press a square for its own last hour. Everything is sized in one unit that grows with the screen; on phones it becomes one scrolling column. Choose over operations-dashboard or fleet-node-status when people read it from across a room, not work in it.',
  category: 'Collaboration - NOC Wall Display',
  componentsUsed: [
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
  ],
} satisfies AstryxPageTemplate;

export default template;
