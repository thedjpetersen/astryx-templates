import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Inline Risk Flag Annotations',
  description:
    'Risky wording marked in place on one contract page: severity shown by shape, color, and underline weight, a page strip with a tick per flag, and margin flags that line up with their words. The open flag shows a ladder of what we ask for, what we settle for, our limit, and their wording; one click rewrites the clause as a redline, settles the flag, and shortens the risk bar, and keeping their wording asks for a reason. Below 1210px the open flag unfolds under its clause. Choose over legal-doc-review-analysis when one contract is worked through clause by clause, not many compared in a grid; choose over contract-diff-negotiation when risk against a playbook is the subject, not changes between versions; choose over doc-comments-review when margin items are policy positions rather than conversation.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
  ],
} satisfies AstryxBlockTemplate;

export default template;
