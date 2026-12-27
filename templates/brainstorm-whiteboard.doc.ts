// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Brainstorm Whiteboard',
  description:
    "FigJam-style brainstorm whiteboard on a pannable, zoomable dotted canvas. Sticky notes sit in four tinted sections whose counts are read from note positions, joined by curved connectors that follow their notes, with marker sketches, live cursors, and a comment pin that opens a reply thread. A bottom tray of drawn tools (select, hand, note, pen, arrow, vote; keys V H S P C D) places and edits notes, draws freehand, links notes, and spends five dot votes; selected notes get a floating bar for paper colour, duplicate, and delete; marquee select, arrow-key nudge, and undo all work. A Votes panel ranks notes and flies to the one you pick; a minimap and zoom island track the camera. Below 900px the minimap and zoom hide, one finger pans, and two fingers zoom. Choose over multiplayer-whiteboard-replay when this is your own live session, with no transport or scripted replay; over kanban-board when ideas sit at free positions, not in workflow columns; over sprint-retro-board when there are no fixed prompts or facilitated steps; over review-cycle-calibration when the objects are ideas, not people in a rated grid.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'Button',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'TextInput',
    'ToastViewport',
    'Tooltip',
  ],
} satisfies AstryxPageTemplate;

export default template;
