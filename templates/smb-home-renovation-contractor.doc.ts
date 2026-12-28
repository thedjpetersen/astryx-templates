import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Home Renovation & General Contractor',
  description:
    'Website for a small renovation company ("Red Pencil Builders") built around before and after pictures you drag. The before side carries the builder’s red pencil notes, and the after side shows what they became, for a kitchen, a bathroom and an attic. Includes license, bond and insurance details, a floor plan estimate builder where you press rooms and choose how far to go, a week-by-week timeline that redraws with the price range, an honest table of recent jobs, and a request for a measuring visit. Choose it for contractors, remodelers, kitchen and bath fitters, and design-build studios.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'DropdownMenu', 'Icon', 'Layout', 'SegmentedControl', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
