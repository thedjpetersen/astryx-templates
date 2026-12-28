import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'SaaS Seat Audit',
  description:
    'License audit for one software contract before it renews: 240 seats drawn as one square each, stacked by weeks since last use, with a draggable line that decides what counts as unused. The headline, the people list and the bill all follow the line. A second view finds people who pay to edit but only look. Take back or downgrade one seat or the whole group with undo, keep exceptions, and see locked seats with the reason. A side panel compares the bill now and after as stacked towers, prices spare seats for new hires, and places the renewal order once every seat is decided. Choose it for seat utilization and cost recovery on a single vendor; choose subscription or billing templates when managing your own plan.',
  category: 'SaaS - SaaS Seat Audit',
  componentsUsed: ['Button', 'EmptyState', 'Heading', 'Icon', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem', 'Selector', 'Slider', 'TextInput', 'Toast'],
} satisfies AstryxPageTemplate;

export default template;
