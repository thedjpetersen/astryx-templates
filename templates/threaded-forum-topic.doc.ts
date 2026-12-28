import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Threaded Forum Topic',
  description:
    'Forum topic page for one question, its best answer, and the discussion underneath. Replies hang off their parents on drawn rails four levels deep: point at a rail to see what a branch holds, press it to fold the branch into a count, and reply in place to land in the right spot. Votes are live, Top / New / Old reorder every group of siblings, and the accepted answer is lifted above the replies with a link that scrolls to it and lights it up. Beside the topic, a map draws the whole thread as one bar per reply with a frame around the part on screen, and picking a person dims everyone else. Below 1100px the map goes and people become a row. Choose over issue-detail when the surface is a community discussion ranked by votes, not a ticket; choose over mail-thread-reader when replies branch; choose over live-event-chat when posts are threaded, not a stream.',
  category: 'Social - Threaded Forum Topic',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
