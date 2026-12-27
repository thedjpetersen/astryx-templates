import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Widget Grid Dashboard',
  description:
    'Storefront dashboard people can rearrange: a 12-column grid of metric tiles with sparklines, a revenue chart with a crosshair readout, category bars, top products, activity, and a goal gauge. "Edit layout" shows column guides, drag grips, and width handles (pointer or arrow keys, with animated reordering), plus Discard and Done. Each widget has a MoreMenu (settings Dialog, duplicate, remove with undo), and a Drawer library adds more. Picking a category filters every sales widget, and the date range recomputes them. Drops to 6 columns on tablets and 2 on phones.',
  category: 'Dashboard - Widget Grid',
  componentsUsed: [
    'Button',
    'Dialog',
    'Drawer',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'MoreMenu',
    'SegmentedControl',
    'Switch',
    'TextInput',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
