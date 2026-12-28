import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Poll & Survey Builder',
  description:
    'Conversational survey builder where the middle of the screen is the real question at full size, edited in place. The left side is the path through the survey with every skip drawn as a connector line; questions can be dragged, moved, added, deleted and put back. The right side sets the kind of answer (one choice, several, 0 to 10, stars, written), whether it is required, where each answer skips to, and the survey color. Skips are also marked on the answers themselves, and a skip that points backwards after reordering is flagged and ignored. Try it runs the same screen as a respondent, follows the skips, and dims the questions that were passed over. Results shows bars, distributions and quotes. Choose it for poll builders, quiz editors, or any editor whose preview is the editing surface, over the fill-in form templates.',
  category: 'Social - Poll & Survey Builder',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
