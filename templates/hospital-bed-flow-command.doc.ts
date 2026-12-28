import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hospital Bed Flow Command',
  description:
    'House-supervisor bed board. A step chart sets patients who will need a bed against beds coming free for the next nine hours, and dragging along it redraws the floor at that time. Four units are drawn as rooms either side of a corridor, each room showing full, leaving, cleaning, open or held. Picking a waiting patient fades every room that can’t take them (wrong unit, no monitor, no private room) and lists the ones that fit, soonest first; holding one takes a patient and a bed out of the forecast together. Discharge times, cleaning and closures can all be changed. The detail panel docks under the floor on tablets and phones.',
  category: 'Healthcare - Hospital Bed Flow Command',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
