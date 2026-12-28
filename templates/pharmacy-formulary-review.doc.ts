import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pharmacy Formulary Review',
  description:
    'Drug-list review for a pharmacy committee. Each drug is a row with its trial result and likely range on a shared axis, its yearly cost, and a four-step tier picker; below, drawn shelves show what patients would pay on each tier. Moving a tier or a try-another-first rule shifts patients between drugs, re-derives plan spend, flags unfair placements, and clears the vote taken on the old proposal. Members vote from seats around a table, with one sitting out over a tie to a maker. Includes three drug classes.',
  category: 'Healthcare - Pharmacy Formulary Review',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
