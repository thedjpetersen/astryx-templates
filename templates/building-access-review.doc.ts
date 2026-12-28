import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Building Access Review',
  description:
    'Quarterly badge review for one building. Four floors shown as small slabs lead to an SVG floor plan with walls, doors and readers, where every room carries the number of badges still to decide; the 620px end panel lists the badges that open the chosen room with 13 weeks of use, longest unused first, and a Keep or Remove choice each. Unused badges can be selected and decided together with undo, a list under the plan removes every badge of someone who left or moved in one press, and Finish lists exactly what stops working. Below 1180px plan and badges share one column. Choose over it-access-requests when the access is to rooms and doors, not to software.',
  category: 'Security - Building Access Review',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
