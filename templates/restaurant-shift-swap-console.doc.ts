import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Restaurant Shift Swap Console',
  description:
    'Approval desk for restaurant staff giving away shifts. The 300px start panel lists swap, drop and open shift requests; the page states one as a sentence with its decision, above a week grid where every day is one column for station coverage in filled and missing pips and for the week of both people, with the shift dashed out of one row and solid in the other. Clashes, less than 10 hours of rest and a missing alcohol card block approval, overtime only warns with its cost, and picking somebody else from the ranked list reruns every rule. Approving moves the shift, refills or empties the coverage, changes hours in the other requests, and can be undone. Below 1040px a request opens in a Drawer. Choose over leave or time-off templates when someone has to take the shift.',
  category: 'Hospitality - Shift Swap Console',
  componentsUsed: [
    'Button',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
  ],
} satisfies AstryxPageTemplate;

export default template;
