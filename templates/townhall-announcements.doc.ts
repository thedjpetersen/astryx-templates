import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Townhall & Announcements',
  description:
    'Company news beside the question queue for the next townhall. Posts carry working embeds: a captioned film with a chaptered seek bar, a before and after map you can drag, and a day drawn to scale. Each post has reactions and a read count that opens by team, and the author can remind the rest. In the queue, votes reorder questions with a line where the 45 minutes run out; the host can answer in writing, and anyone can ask with or without a name. Choose over messaging-shell when one person writes to the whole company; choose over timeline when posts are read and answered rather than logged; choose over meet-recap before the townhall, when questions are still being gathered.',
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'ToastViewport',
  ],
} satisfies AstryxPageTemplate;

export default template;
