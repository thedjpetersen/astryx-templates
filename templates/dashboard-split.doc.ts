import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Split Dashboard',
  description:
    'Billing dashboard in two full-height panes without cards. The left pane is one revenue chart whose headline follows the pointer, with supporting stats and recurring-revenue movement. The right pane shows plan mix and recent invoices with payment retry. Selecting a plan re-scopes both panes; they stack on narrow viewports.',
  category: 'Dashboard - Split',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'HStack',
    'Icon',
    'Layout',
    'SegmentedControl',
    'StatusDot',
    'Text',
  ],
} satisfies AstryxPageTemplate;

export default template;
