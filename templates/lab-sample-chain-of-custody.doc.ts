import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Lab Sample Chain of Custody',
  description:
    'Specimen tracker where every blood tube is a row on one shared time axis: a bar for each person who held it, a hatched hole where nobody did, and a line where its result stops being good. The chosen tube shows a drawn, barcoded tube, its temperature log against the safe band, and each handoff with a signature. Signing for a tube needs a seal check, a name check and a drawn signature; a gap has to be explained before the next handoff, and a tube that is too old can only be redrawn. Filters, search and time-left order all derive from the same handoffs.',
  category: 'Healthcare - Lab Sample Chain of Custody',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
