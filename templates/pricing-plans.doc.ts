import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pricing Plans',
  description:
    'Public pricing page for a product that charges by seat and by usage. An estimator bar (people Slider, events Slider, monthly or yearly SegmentedControl) prices three plan cards for that exact team and marks the cheapest one that fits. A draggable SVG cost chart shows where the higher plan becomes cheaper, a sticky-header comparison table can hide rows that match, CollapsibleGroup holds the questions, and a checkout Dialog opens with the same numbers.',
  category: 'Commerce - Pricing Plans',
  componentsUsed: [
    'Button',
    'Collapsible',
    'CollapsibleGroup',
    'Dialog',
    'DialogHeader',
    'DropdownMenu',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
