// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Notes Workspace Home',
  description:
    'Working block editor and shared home page for the fictional workspace Foldnote (umber accent), where every page icon is folded paper. A 260px page tree with search, stars, and private pages sits beside one 760px column under an SVG paper cover. Blocks are text, heading, to-do, toggle, callout, and a projects database; Enter splits a line, Backspace removes an empty block, a slash opens the block menu, and Markdown-style shortcuts work. Projects switch between a table and a drag-and-drop board, status changes show in both, and each project opens as its own page. New page, change icon, star, trash, and undo all work. On a phone the tree moves into a Drawer. Choose over read-later-library when pages are written and nested here rather than saved to read; choose over doc-comments-review when the job is writing, not reviewing with comments.',
  category: 'Startup Showcase',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'DropdownMenu',
    'Icon',
    'IconButton',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
