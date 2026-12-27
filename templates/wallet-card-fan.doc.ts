import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Wallet Card Fan',
  description:
    'Wallet of six cards with drawn finishes: brushed metal, topographic lines, a transit map, a coffee stamp card, a museum pass and an airline card. The cards rise out of a leather pocket as a fanned hand on wide stages and a stacked pocket on phones. Picking one lifts it to the middle while the rest tuck away; it leans under the pointer, turns over to show its numbers, frosts over when frozen, and drags back down to the pocket. Hold to pay runs a real charge through the balance and the latest activity, with matching actions for transit rides, stamps and passes. Arrow keys change cards and Escape puts the card back. Choose when cards themselves are the interactive surface rather than static payment rows.',
  category: 'Interaction - Wallet Card Fan',
  componentsUsed: [
    'Button',
    'Icon',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
