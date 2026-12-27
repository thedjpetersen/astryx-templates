// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Sprint Retrospective Board',
  description:
    "Facilitated sprint retrospective in three working steps. A header holds the sprint name, a Write, Vote, Discuss stepper, and a timer with start, pause, and add a minute. Write covers everyone else's cards until you show them; Vote gives each person five dots, with ballots showing what is left per person; Discuss walks the cards in vote order on a large topic stage with notes and Next topic. Three tinted columns (Went well, Got in the way, Try next) hold signed and unsigned cards that drag to move or stack, with the same moves in a card menu, and any card can become an action. A 336px actions panel lists owners, due dates, and items carried over from the last sprint. Below 1100px columns sit behind a segmented switch with Actions as the fourth tab. Choose over kanban-board when cards are reflections in fixed prompts, not tasks in workflow states; over sprint-board-backlog when the surface is the ceremony after the sprint, never points or capacity; over brainstorm-whiteboard when the session is structured and facilitated, not a free canvas; over meet-recap when the team is in the session, not reading a finished one.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'CheckboxInput',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'MoreMenu',
    'SegmentedControl',
    'SegmentedControlItem',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
