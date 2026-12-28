import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Browser Node Popup',
  description:
    'Browser extension popup shown where people meet it: hanging from its toolbar button over a web page an agent is working on. It draws the live bridge from site to browser to machine, sets access per site (Off, Read, Control), asks before risky steps, and offers send page, pick element and screenshot. The page answers with an agent cursor and a frame around the tab. Choose over browser-permissions-manager when the story is the popup rather than a full settings page.',
  category: 'AI Chat - Browser Extension',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
  ],
} satisfies AstryxPageTemplate;

export default template;
