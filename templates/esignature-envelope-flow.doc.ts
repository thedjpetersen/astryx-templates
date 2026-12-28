import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'E-Signature Envelope Builder',
  description:
    'A real three-page lease on a desk, with tags showing who signs where. Signing walks from tag to tag with a red Sign here flag: a signature is typed in one of three handwriting styles or drawn on a pad with a pen line that thickens on the way down, then stamps the page, and the document moves to the next person until everyone is done and it gets a seal. Editing picks a tag and puts it on a paragraph by click or drag, hands it to someone else, or changes the signing order. Page thumbnails, a progress bar, a ring around each signer and a log follow along. Choose over form-wizard when people sign a document in order instead of filling in answers.',
  category: 'Business - E-Signature Envelope Builder',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
