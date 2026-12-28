import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Glasses Ambient Home',
  description:
    "Smart-glasses home seen through one lens of a pair of frames, over a dusk street. Three screens: pairing code, resting clock, and a home list that opens questions, walking directions, running agents and a voice note. Swipe, pinch and back gestures sit under the lens as wristband controls and arrow keys. The lens stays dark optics while the page follows the scheme. Choose over cli-pairing-console when the surface is the wearable's own display.",
  category: 'AI Chat - Glasses Ambient Home',
  componentsUsed: [
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
