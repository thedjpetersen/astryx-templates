import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Presenter View',
  description:
    "Presenter view: what the speaker sees while the room sees one slide. The slide on screen with a laser pointer and a black screen, large speaker notes with a size slider, a 404px panel with a running clock, a pace bar made of each slide's planned time that says how far behind or ahead you are, the next slide, and the whole talk to jump through, and big Back and Next buttons. Choose over slide-editor-canvas when nothing is edited and someone is talking; choose over deck-review-comments when the audience is live.",
  category: 'Slides - Presenter View',
  componentsUsed: [
    'Button',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutFooter',
    'LayoutHeader',
    'LayoutPanel',
    'Slider',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
