import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Invoice Builder',
  description:
    'Invoice editor with the form on the left and the finished paper on the right, linked both ways: focusing a field outlines the part of the invoice it changes, and clicking the paper puts the cursor in its field. Line items are a ruled table you type into, with saved items, discount in percent or dollars, tax, payment terms that set the due date, a note, and an ink color. An Email view shows the message that carries it. Send checks for missing details, asks where to send it, and notices later edits; Mark as paid stamps the paper. Below 1200px one pane shows at a time with the amount due pinned. Choose over form-page and form-side-sheet when the other pane is a live document computed from the form; choose over cart-checkout-flow when the person is writing a bill rather than paying one.',
  category: 'Finance - Invoice Builder',
  componentsUsed: [
    'Button',
    'DateInput',
    'Dialog',
    'DialogHeader',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'NumberInput',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Switch',
    'TextArea',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
