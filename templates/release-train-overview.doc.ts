import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Release Train',
  description:
    'Weekly releases as a train station. A split-flap departure board lists each release with its date, its place on the line from cut to everyone, and a status that is worked out and never typed in. Under it, the selected release is a drawn train with one car per change, then its rollout with half-dial gauges and limits, a cherry-pick queue, and checks. Letting in the cherry-pick that fixes a failing check adds a car and frees the rollout; cutting a branch opens the next train; a car can move to a later one. Choose over feature-gate-console when the subject is what ships when, and over kanban-board when work is grouped by release.',
  category: 'Planning - Release Train',
  componentsUsed: [
    'Avatar',
    'Button',
    'Heading',
    'Layout',
    'Popover',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
