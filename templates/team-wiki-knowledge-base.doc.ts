// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Team Wiki & Knowledge Base',
  description:
    "Team wiki where every page says when someone last checked it. A 288px page tree marks pages whose 90-day check ran out and filters by title and text; the article has a verification strip with a dial that runs down, tinted callouts (tip, care, stop), a who-does-what table, a tickable runbook timeline, a drawn rollout chart, code blocks, and links between pages; a 236px contents list follows the scroll and names the owner. Sections changed since the last check are flagged in place and can be cleared one by one; Edit turns paragraphs into fields and flags what changed; Linked from is computed from the text with the sentence around each link; New page adds to the current section. Below 1240px contents move into a header menu; below 860px the tree opens in a drawer. Choose over notes-workspace-home when pages are owned and verified reference, not a block editor with databases; over doc-comments-review when a page is read in place, not in a review pass; over office-shared-drive when the tree organises written pages, not files with sharing; over team-hub-home when the job is reading and keeping pages true, not a daily hub.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'CodeBlock',
    'Drawer',
    'DrawerHeader',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'TextArea',
    'TextInput',
    'TreeList',
  ],
} satisfies AstryxPageTemplate;

export default template;
