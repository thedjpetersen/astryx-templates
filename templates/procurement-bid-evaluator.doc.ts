import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Procurement Bid Evaluator',
  description:
    "Weighted scoring of five sealed bids. Six sliders that always add up to 100 re-rank the bids while they move, and each one says at what weight another bid would win. The ranking shows where every bid's points come from beside its price, worst case, and the budget line. A side-by-side comparison lists the score and the fact behind it; opening a score shows all three reviewers and lets you change yours. Recommending a bid asks for a reason and warns about anything still missing.",
  category: 'Operations - Procurement Bid Evaluator',
  componentsUsed: [
    'Banner',
    'Button',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'Slider',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
