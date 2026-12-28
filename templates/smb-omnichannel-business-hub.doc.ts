import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Small Business Omnichannel & Artifacts Hub',
  description:
    'Companion workspace for a one-person business ("Paloma\'s Cakes") with four tabs that share one set of records. Share previews one booking card as an Instagram story, a Facebook post, or a WhatsApp chat, and booking inside the phone adds a row tagged IG, FB, or WA. Today lists orders by pickup time with oven capacity, allergy flags, and Confirm, which puts the deposit in Books and an invoice in Folders. Books logs cash, card, and supplies against a live December total. Folders holds quotes, contracts, invoices, permits, job photos, and Q4 taxes, with files that live in several folders, versions, and view-only access for the accountant. Choose it to run a small business that sells through social channels.',
  category: 'Small Business Sites',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Icon',
    'NumberInput',
    'SegmentedControl',
    'Switch',
    'TabList',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
