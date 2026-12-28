import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Glasses Voice Chat',
  description:
    'Hands-free voice chat on a smart-glasses display, seen through the lens on a trail. A waveform carries the state from listening to thinking to speaking; words appear as they are heard, and every answer brings one picture (a climb profile, a message, a photo or a song) and one next action. A talk button, things to ask and a transcript drawer sit around the lens. Choose over app-window chat templates when the surface is a wearable display.',
  category: 'AI Chat - Wearable HUD',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
  ],
} satisfies AstryxPageTemplate;

export default template;
