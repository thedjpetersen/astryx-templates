// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Read-Later Library',
  description:
    "Read-later library with a three-pane frame: shelves and tags, an article list, and a reader. The list filters by the minutes you have, using time left rather than total length, and each row's bar shows length and progress. In the reader, selecting words opens a four-color highlighter; notes sit in the margin beside their words and move aside for each other. Scrolling advances progress and starts unread pieces, archiving can be undone, and a Highlights shelf collects every quote and jumps back to it. Text size and tags are editable. Two panes under 1280px, one under 860px. Choose over inbox for saved long-form reading, not correspondence.",
  category: 'Learning - Read-Later Library',
  componentsUsed: [
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Popover',
    'SegmentedControl',
    'SegmentedControlItem',
    'Selector',
    'Slider',
    'TextArea',
    'TextInput',
    'Toast',
    'Token',
  ],
} satisfies AstryxPageTemplate;

export default template;
