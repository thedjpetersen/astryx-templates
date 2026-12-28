import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Radiology Prior Auth Workbench',
  description:
    'Workbench for proving to an insurer that a scan is needed. The doctor’s note sits on a sheet of paper beside the insurer’s questions, with measured lines joining marked words to the question they answer. Press Find on an open question, then pick the words or the chart page that prove it; proof that doesn’t fit is kept but flagged. The same links drive the approval odds, the queue marks and the pages in the packet, and missing proof can be asked of the doctor. Lines drop away and the note stacks below the questions on narrower screens.',
  category: 'Healthcare - Radiology Prior Auth Workbench',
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
