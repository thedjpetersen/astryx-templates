import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'CRM Contact Record',
  description:
    "One person and how well you know them: a warmth chart of half a year of touches, details that edit in place, the open deal as a row of arrow-shaped stages, a composer for notes, emails, calls and to-dos, and one history of everything that happened with a talk-time wave on recorded calls. Logging a touch grows this week's bar and can change the word above it; moving a stage or finishing a to-do writes itself into the history and updates the deal total. History filters by kind. Side columns hold deals, to-dos and coworkers; phones switch between Activity, Deals and Details. Choose over issue-detail when the record is a person, and over profile-page when fields edit in place and activity is written, not just read.",
  category: 'Business - CRM Contact Record',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextArea',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
