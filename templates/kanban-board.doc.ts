import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Kanban Board',
  description:
    'Sprint board with work-in-progress gauges, a live burndown, and columns that drag, fold and change limits. Cards drag to any position, move by keyboard or menu, and show priority, step progress, pull request, age and blockers; an end Drawer edits every property. Phones get one snapping column per screen with a column tab strip.',
  category: 'Tools - Kanban Board',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'Drawer',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'MoreMenu',
    'Selector',
    'TextInput',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
