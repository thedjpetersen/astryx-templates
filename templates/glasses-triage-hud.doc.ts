import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Glasses Triage Card',
  description:
    "Smart-glasses display for answering agents one question at a time. Each question shows why it matters now and its choices with the agent's pick first; pinching answers it, a confirmation says what happens next, and a side list records the outcome with undo. Details and Later are gestures too. Choose over glasses-ambient-home when the wearer is working through a queue of decisions.",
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
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
