import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Hero Section Showcase',
  description:
    'Four opening screens for Perch, an app that names a bird from ten seconds of song. Wire centres the line above seven birds you can press to hear; Phone sets copy beside a working listening screen; Dawn is a full-width scene whose Slider moves the sky and wakes the birds in order, with a validating email form; Letters sets one word across the page with birds sitting on it. Each song is written as notes that draw the sonogram and play through Web Audio, and the bird you last heard carries over when you switch heroes. Below 640px the wire holds five birds and the switcher becomes a menu. Choose over marketing-cta-banners when the section opens the page, over marketing-social-proof when customers are not the subject, and over marketing-header-newsletter for a product, not a publication.',
  category: 'Marketing - Hero Section Showcase',
  componentsUsed: [
    'Button',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
