import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Two-Sided Marketplace Landing',
  description:
    'Landing page for a two-sided gear-rental marketplace ("Kitloop"). The hero is a workshop shadow board: renting takes a thing off the wall and leaves its painted outline, lending turns the wall to outlines you fill with your own things. The two display-size words "Rent it" and "Lend it" are the switch, and the whole page follows them: colors, the ticket (a days Slider that prices a rental, or a monthly total for what you hung up), one weekend told from both sides, the split of a payment, and the questions. A searchable city list and a footer that offers the other side close it out. Choose it over saas-landing-page when the product has two audiences rather than one.',
  category: 'Marketing - Two-Sided Marketplace Landing',
  componentsUsed: [
    'Button',
    'Collapsible',
    'DropdownMenu',
    'Icon',
    'Layout',
    'SegmentedControl',
    'Slider',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
