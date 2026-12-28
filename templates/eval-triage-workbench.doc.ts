import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Eval Triage Workbench',
  description:
    "Review desk for deciding whether a new model can ship. The candidate's pass rate and its gap to the baseline sit beside a strip with one column per case; below it, a case queue, both answers side by side with tools and differing words marked, and a scoring panel with failure tags. Scores override the automatic check, move the case between groups and change the pass rate. J, K, P and F work from the keyboard. Choose over error-events-monitor when people are judging model answers.",
  category: 'AI Chat - Evals',
  componentsUsed: [
    'Button',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
