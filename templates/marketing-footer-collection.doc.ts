import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Footer Collection',
  description:
    'Five footers for one site, Saltline, a night-ferry company, stacked in one scroll so they can be compared on layout alone. Waterline draws a ferry between two shores above a full sitemap, a sign-up, live sailings and a language menu; Slim is one row; Departures leads with tonight’s sailings and closes on the name set across the page; Centered is for campaign pages; Booking changes a fare in place by language and currency. Language, currency and sign-up belong to the visitor: change one footer and all five follow, in English, German or Norwegian, and the ferry sails to the other shore once the email validates. Below 640px link columns fall to two and the jump control becomes a menu. Choose over marketing-cta-banners when the section ends the page, and over marketing-navbar-flyouts when the links sit at the bottom, not the top.',
  category: 'Marketing - Footer Collection',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextInput',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
