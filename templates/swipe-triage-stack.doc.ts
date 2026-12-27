import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Swipe Triage Stack',
  description:
    'Card stack for clearing out old screenshots with one flick each. The card follows the pointer 1:1 and leans away from where it was grabbed, release is judged on distance plus speed, and the cards behind step forward in proportion to the pull. Right keeps, left deletes, up saves for later; the buttons and arrow keys throw the card the same way, and undo flies it back in. A decisions panel lists every verdict and lets any of them be flipped, and nothing is deleted until a review screen shows what will go and how much space it frees. Fourteen drawn screenshots. Choose when items need a fast one-at-a-time keep or toss verdict rather than a browse grid.',
  category: 'Interaction - Swipe Triage Stack',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Kbd',
  ],
} satisfies AstryxPageTemplate;

export default template;
