import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Side Sheet Form',
  description:
    'Commerce discounts admin: a searchable table of codes (value, usage, dates, status) with an editor sheet docked to the right edge (LayoutPanel in the Layout end slot, a full-width Drawer on phones). The sheet leads with a coupon preview drawn from the draft, then type, value, code, schedule, scope and note fields above pinned Cancel / Save actions. Drafts are kept per row, arrows walk the list, and delete offers undo.',
  category: 'Form - Side Sheet',
  componentsUsed: [
    'Badge',
    'Button',
    'DateInput',
    'Drawer',
    'EmptyState',
    'FormLayout',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'NumberInput',
    'RadioList',
    'Switch',
    'Table',
    'Text',
    'TextArea',
    'TextInput',
    'VisuallyHidden',
  ],
} satisfies AstryxPageTemplate;

export default template;
