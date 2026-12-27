import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Source Citation Popover',
  description:
    'Citation popover shown where it is used, in an AI-written board summary. Each claim is marked by how well it matches its source: a quiet underline when they agree, an amber wash when they differ, a dashed red line when nothing supports it. The popover shows a miniature of the source page, the exact section, page, and paragraph, the quoted sentence with the deciding words highlighted, a side-by-side of the two values when they disagree, and actions to confirm, correct, or remove the claim. A 560px drawer opens the whole page. Choose over legal-research-memo when the popover is the thing to reuse, not the full memo; choose over risk-flag-annotations when the question is whether a statement is true, not whether a term is acceptable; choose over comment-thread-popover when the popover holds evidence rather than replies.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'Popover',
  ],
} satisfies AstryxBlockTemplate;

export default template;
