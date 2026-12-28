import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Corporate Card Program',
  description:
    'Company card manager built on illustrated card faces: a gallery of physical cards (chip, solid stripes) and virtual cards (outlined), each with a spend meter, beside a panel for the picked card. Freezing frosts the card face, a slider sets the monthly limit, tiles block kinds of shops, virtual cards lock to one shop, and missing receipts can be added per purchase. New cards are designed in a dialog with a live preview. Choose over expense-approval-queue when managing the cards themselves (limits, freezes, shop locks) rather than approving reports; choose over fin-spend-policies when setting one card, not company rules; choose over budget-tracker for company money.',
  category: 'Workforce Finance',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'EmptyState',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
