import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Live Meeting Stage',
  description:
    'A live meeting from the host seat, with drawn participants. The stage shows what matters now (a deck with pages, a pinned person or whoever is speaking) beside a strip of people, or everyone in a grid. The active speaker gets a ring, a voice meter and a moving mouth, follows the live captions under the stage, and always has a place in the strip. The dock has mic, camera, present, reactions that float up with the sender\'s name, raise hand, captions and leave, which ends in a page with a way back in. A 340px panel holds chat with unread counts and people, with a queue of raised hands to give the floor to, mute for one or everyone, pin and remove. The room follows the colour scheme while video and slides keep their own colours. Below 1120px the panel opens in a BottomSheet, below 760px people sit two across under the stage. Choose over video-call-layout when captions, presenting, reactions and hosting a hand queue are the point rather than the plain tile grid workspace.',
  category: 'Office - Meeting Captions',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'MoreMenu',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
