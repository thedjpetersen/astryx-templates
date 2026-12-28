import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Public Comment Moderation',
  description:
    'City clerk’s desk for letters before a hearing: a docket with how people lean on each item, a dot for every letter by side, and a reader that marks private details. Form letters arrive as one row and can be counted once, which changes the tally in place. Phone numbers and emails must be blacked out before publishing; holding a letter asks for a reason.',
  category: 'Civic - Public Comment Moderation',
  componentsUsed: ['Layout', 'LayoutHeader', 'LayoutContent', 'LayoutPanel', 'Heading', 'Button', 'SegmentedControl', 'Selector', 'Switch', 'EmptyState', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
