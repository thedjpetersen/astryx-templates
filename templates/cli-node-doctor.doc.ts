import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'CLI Node Doctor',
  description:
    'Health check for one agent machine. A plain verdict, a network route that shows which hop is slow, and a ping history sit above checks grouped by area; every open problem explains itself and carries its command and a one-click repair. A dark terminal panel prints the same run, and repairs change the checks, the route and the verdict. Choose over cli-pairing-console when the machine is already paired and something on it is unwell.',
  category: 'AI Chat - CLI Diagnostics',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
