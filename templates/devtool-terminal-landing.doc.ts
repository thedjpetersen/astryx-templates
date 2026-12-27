import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Dev Tool Landing',
  description:
    'Landing page for a build tool ("Quarry") whose hero joins a stone pit to a real terminal. Thirty packages are blocks on terraces; press one, or type a command, and everything that depends on it is cut again in yellow while the log prints what came from cache. Below it: a full-bleed build-time comparison driven by a repo-size slider, a shared-cache grid of machines by commits, tabbed set-up files in dark code blocks, and three copyable install steps. Choose it when a command-line product should let visitors use the command line on the page.',
  category: 'Marketing - Dev Tool Landing',
  componentsUsed: [
    'Button',
    'CodeBlock',
    'DropdownMenu',
    'Icon',
    'Layout',
    'Slider',
    'TabList',
  ],
} satisfies AstryxPageTemplate;

export default template;
