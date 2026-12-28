import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Cross-Platform Post Composer',
  description:
    'Composer for one post or a whole thread, sent to several networks at once. Each post in the thread sits on a connecting line with its own text, pictures, poll and a character ring that counts against the tightest network switched on; text over the limit is highlighted in place and Split cuts it at a sentence into the next post. Pictures are flagged until they are described. The right side is the same thread inside a feed, per network, with working likes and poll votes. Drafts, lined-up and posted items are listed on the left, Later offers send times, and anything sent or lined up can be taken back. Below 860px writing and feed swap with a switch. Choose over newsletter-composer when the artifact is a social post, not a block-built email; choose over mail-compose when reach is decided by networks, not recipients.',
  category: 'Social - Cross-Platform Post Composer',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
