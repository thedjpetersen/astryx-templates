import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Issue Detail',
  description:
    'One issue in full (PLAT-482), from the report to the merged fix. A 720px reading column holds an editable title, a drawn timeline of the bug, sub-issues with a segmented progress strip and drawn status pies, pull requests with checks you can rerun and merge, and an activity list with comments, replies, reactions and a composer. A docked panel holds the properties, each one a menu (S, P, A and C open them from the keyboard). Merging a pull request closes its sub-issue, and every change is written to the activity. Below 1040px the properties wrap under the title. Choose over kanban-board when the page is about one ticket, and over deployment-detail when the subject is a planning issue and not a build.',
  category: 'Planning - Issue Detail',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutPanel',
    'SegmentedControl',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
