import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Event RSVP',
  description:
    "Event page built around one question: a sticky side column with a generated poster, hosts and a reply breakdown, beside a title, when and where, and an 'Are you coming?' card. Yes, Maybe and No each open their own follow-up (room or online with a guest stepper, when you will know, a note to the host), and the answer recomputes the counts, fills your seats in a drawn room plan, updates the guest list and marks which agenda sessions you can follow online. Below sit an agenda with speakers and saved sessions, a video link with copy, an SVG venue map with directions, a filterable guest list, and a question thread. Stacks to one column with the poster as a banner on small screens. Choose over profile-page when the document is an EVENT with a response funnel, not a person; choose over pricing-plans when the choice is attendance, not a purchase tier; choose over deck-review-comments when discussion is a light comment thread on a page.",
  category: 'Calendar - Event RSVP',
  componentsUsed: [
    'Avatar',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextArea',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
