import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Returns & Exchange',
  description:
    'Customer return flow in four steps: pick items and reasons, exchange or refund each one, choose how to send it, get the label. Exchanges have color swatches and sizes that redraw the garment and mark what is sold out, and the reason suggests a size. A docked summary keeps the refund, store credit bonus, and shipping fee current, and turns into a bottom bar and Drawer on small screens. The last step has a printable label with a QR code that really scans.',
  category: 'Commerce - Returns & Exchange',
  componentsUsed: [
    'Button',
    'CheckboxInput',
    'Drawer',
    'DrawerHeader',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'Step',
    'Stepper',
    'Switch',
    'TextArea',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
