import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Due Diligence Data Room Review',
  description:
    'A data room for the lawyers checking a company before a deal closes. Folders carry progress rings that show how much is read and how much is flagged, the list shows each document’s reader, length and finding, and the preview opens on the page that caused the finding, with the reader’s name as a watermark. Marking, flagging and asking all happen under the page, and every ring and count follows. The second section tracks questions to the company: answered and needing a check, waiting (with late ones marked), and closed, each linked to its document. Folders become a selector below 1240px, and below 860px the list and the page take turns on screen. Choose over office-shared-drive when files are being reviewed against a deadline, not stored and shared; choose over discovery-review-queue when documents are organized by folder and lead to questions, not coded one after another; choose over matter-workspace when the surface is the review itself, not the hub around it.',
  category: 'Legal AI',
  componentsUsed: [
    'Avatar',
    'Button',
    'EmptyState',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'TextArea',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
