import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Slide Deck Viewer',
  description:
    'Presentation viewer with a 112px thumbnail rail, a stage that fits the slide to the space left, and editable presenter notes with a timing strip that shows each slide by its speaking time. Slides are vector drawings that lay themselves out for 16:9 or 4:3 and paint the same in thumbnails, stage and full-screen show. Arrow keys, Home, End, N and P work, and skipped slides leave the show and its time. Choose over file-browser-preview when the surface pages through one document, and over ai-chat-artifact when there is no chat.',
  category: 'Content - Slide Deck Viewer',
  componentsUsed: [
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'ToggleButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
