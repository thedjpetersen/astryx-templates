import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Careers Page',
  description:
    'Jobs page for a small company ("Longtable") drawn as one long dinner table: 55 illustrated people and 11 empty red chairs, one for each open role. Pressing a chair opens that role in the list; filtering by team, place, or search dims everyone else at the table; applying seats you with a name card. Below it: role rows that open in place with a pay range drawn to one scale, a calculator for what a year is worth (pay, shares, health, retirement), and a four-step hiring timeline. Choose it when the page sells a team and its open roles rather than a product.',
  category: 'Marketing - Careers Page',
  componentsUsed: [
    'Button',
    'Dialog',
    'DropdownMenu',
    'EmptyState',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Slider',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
