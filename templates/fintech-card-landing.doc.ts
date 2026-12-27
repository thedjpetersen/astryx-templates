import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fintech Card Landing',
  description:
    'Landing page for a metal company card ("Keel"). The hero is the object itself: a card with a real edge, brushed grain, and a ship\'s hull engraved across it that turns with the pointer. Choose one of four metals, type a name to see it engraved, turn it over, and order that exact card in a dialog. Below it: spending rules that approve or refuse a list of charges live, a receipt matched line by line to ledger accounts, a cash-back slider, and plain regulatory small print. Choose it when a finance product has a physical card worth staging.',
  category: 'Marketing - Fintech Card Landing',
  componentsUsed: [
    'Button',
    'Dialog',
    'DropdownMenu',
    'Icon',
    'Layout',
    'Slider',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
