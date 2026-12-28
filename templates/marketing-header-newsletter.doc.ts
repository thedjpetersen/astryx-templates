import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Page Headers & Newsletter Sections',
  description:
    'The top and the bottom of a page for Contour, a weekly letter about one place on the map. Four headers: a full-width map of the latest issue with next and previous, a masthead whose letters are cut out of the terrain and change with the topic, a shelf of five covers, and a category page whose filters change the title, the count and the list. Three sign-ups: a one-line strip, a letter you can read before you subscribe with a choice of how often and which topics, and a closing colour field. The contour maps are computed from each issue’s hills, issues open in a Dialog, and every form validates and confirms on its own. Below 640px the map moves under the text and covers scroll in their own row. Choose over marketing-hero-showcase for editorial pages, and over marketing-cta-banners when the goal is an email address.',
  category: 'Marketing - Page Headers & Newsletter Sections',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'RadioList',
    'RadioListItem',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
