import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Comparison Table (Frozen Column)',
  description:
    'Pricing-plan comparison matrix with a frozen label column and sticky plan header: a team-size Slider and monthly/annual SegmentedControl re-price every plan with live savings, the recommended column is outlined end to end, feature groups collapse to per-plan pips, custom glyphs mark checks, limits, unlimited, and add-ons, and an estimate bar opens an order review Dialog.',
  category: 'Table - Frozen Column',
  componentsUsed: [
    'Button',
    'Dialog',
    'DialogHeader',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
