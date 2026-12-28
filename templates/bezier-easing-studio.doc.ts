import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Easing Curve Studio',
  description:
    'Easing curve studio: shape how something moves, race it, and copy the code. A large SVG graph takes a cubic-bezier with two draggable handles or a spring with one handle at the top of its first bounce (up for more bounce, sideways for speed); arrow keys nudge either. Six presets per kind sit under it. Beside it, three race tracks run the move against the one that is live now and against no easing, each leaving dots at equal steps of time so the wide gaps show the speed. Play, scrub, and slow to a crawl; a drawer, a menu, and a like button replay the same move. The code box writes the move as CSS cubic-bezier() or linear(), or as JavaScript. Choose over keyframe-timeline templates when one easing is being shaped, not a sequence.',
  category: 'Creative - Easing Curve Studio',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
    'Slider',
  ],
} satisfies AstryxPageTemplate;

export default template;
