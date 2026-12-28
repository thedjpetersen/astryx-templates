import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'CPA, Tax & Bookkeeping Firm Website',
  description:
    'Website for a two-partner accounting firm ("Okafor & Dale") that shows the job before the pitch: press receipts in a shoebox and an adding machine prints them on its tape. One question, sole proprietor, LLC, or S corporation, then drives the whole page: three plans priced on a ruled ledger sheet with a transactions slider, a checkable 2027 deadline list by quarter, and a manila folder of the papers to bring. Ends with choosing a partner and a free half hour. Choose it for accountants, bookkeepers, tax preparers, or other professional services that want prices in the open.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'CheckboxInput', 'Icon', 'SegmentedControl', 'Slider', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
