import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Session Sheet Stack',
  description:
    'AI chat with a stack of side sheets for following work down to the line of code: a test run, a helper agent, a source file and logs link to each other, and each link lays a new sheet on top. Lower sheets stay visible as 44px named edges that peel on hover and return on click, Escape takes off the top sheet, and accepting a one-line fix updates the file, the test run and the conversation. Phones stack sheets from the bottom with visible lips. Choose over ai-chat-tool-stream when people drill through linked evidence rather than read one tool log.',
  category: 'AI Chat - Sheet Stack',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Spinner',
  ],
} satisfies AstryxPageTemplate;

export default template;
