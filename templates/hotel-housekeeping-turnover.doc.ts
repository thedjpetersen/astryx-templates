import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hotel Housekeeping Turnover',
  description:
    'Turnover board for a 36 room hotel before check-in. Three floors are drawn as corridors with rooms on both sides, each with its state and the time its next guest arrives; underneath, every cleaner’s afternoon is a row of rooms on one time axis. Finish times are added up from the order of the rooms, so the page opens with how many will be late, and moving a room up or to somebody else redraws the axis, the floors and the arrivals. The 360px end panel takes the chosen room through its next step: assign, start, finish, five checks, ready, or clean again. Filters fade the other rooms. Below 1080px a room opens in a BottomSheet and phones keep six rooms across. Choose over kanban or dispatch templates when work belongs to numbered rooms with a guest on the way.',
  category: 'Hospitality - Housekeeping Turnover Board',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'CheckboxInput',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
