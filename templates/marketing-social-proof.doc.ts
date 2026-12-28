import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Social Proof Sections',
  description:
    'The customers page for Rota, which works out who is on shift. A quote stage gives one customer at a time the whole width in their own colour, driven by a row of eight logos, arrow keys, swipes or buttons. Below it, a before-and-after line for each customer shows the minutes saved, adds up to the headline, and links back to that customer’s quote. Last come short reviews filtered by who wrote them, over the full spread of scores. Below 960px the mark moves behind the lower corner; below 640px logos lose their names and reviews go to one column. Choose over marketing-hero-showcase when customers are the subject, and over marketing-team-sections when the people are theirs, not yours.',
  category: 'Marketing - Social Proof Sections',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
