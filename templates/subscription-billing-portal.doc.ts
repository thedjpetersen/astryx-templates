import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Billing Portal',
  description:
    'Self-serve billing page for a workspace: the next bill worked out from plan, discount, and usage pace, meters that show where the month will end, saved cards, and a year of invoices. Changing plan opens a Dialog that draws the days left in the month and the exact credit, charge, and amount due today. A declined invoice can be paid from the top of the page, a card preview fills in as you type, cancelling offers a discount or a pause based on the reason, and each invoice opens in a Drawer.',
  category: 'Commerce - Billing Portal',
  componentsUsed: [
    'AlertDialog',
    'Button',
    'Dialog',
    'DialogHeader',
    'Drawer',
    'DrawerHeader',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
