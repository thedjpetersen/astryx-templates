import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Artisan Maker & Boutique Shop',
  description:
    'Shop for a one-person ceramics and textiles studio ("Low Kiln") that sells in numbered batches. The hero is a still life of the whole batch, and picking a glaze re-colors every piece in it and the shop below. Each piece also has its own color switcher and says how many are left. Includes a lookbook of three scenes you can buy as a set, a slider that follows one mug through nineteen days in the studio, a bag with cloth gift wrap and a handwritten tag you can see, and a stockist list. Choose it for potters, weavers, and small makers.',
  category: 'Small Business Sites',
  componentsUsed: ['Button', 'Drawer', 'DropdownMenu', 'Icon', 'IconButton', 'SegmentedControl', 'Slider', 'Switch', 'TextInput'],
} satisfies AstryxPageTemplate;

export default template;
