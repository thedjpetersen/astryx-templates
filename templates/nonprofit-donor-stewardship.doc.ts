import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Donor Stewardship Desk',
  description:
    'Donor desk for a small library charity: a donor list with giving sparkbars and overdue thanks, a record with twelve years of gifts stacked by campaign and a dated history of gifts, calls and visits, and a thank-you panel that writes the card, call notes or email. Sending closes the gift, dates the thanks in the history and lowers the count still to thank, with undo.',
  category: 'Civic - Donor Stewardship Desk',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'SegmentedControl', 'TextInput', 'EmptyState', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
