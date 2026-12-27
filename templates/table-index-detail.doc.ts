import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Index/Detail Table',
  description:
    'Field-service dispatch board: a job table grouped by progress, with arrival-window lanes and a crew load filter. The selected row fills an end-panel inspector with visit steps, a site map, quote breakdown, and site history that jumps selection. Actions move the job between groups.',
  category: 'Table - Index/Detail',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Kbd',
    'Layout',
    'SegmentedControl',
    'Selector',
    'Table',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
