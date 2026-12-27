import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Construction RFI Tracker',
  description:
    "Architect's RFI desk built around the drawings. The left column shows whose court each open question is in (one ball per RFI, red when late) over a list with aging bars against the ten-day limit. The centre is an SVG sheet viewer with four drawings on one column grid (framing, plan, ducts, lighting) that glides to the revision cloud of the selected RFI. The right column holds the question, how long each party had it, the cost, and an editable response to sign, stamp, send back, or reopen. Counts, late days, and undecided cost follow every move.",
  category: 'Operations - Construction RFI Tracker',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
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
