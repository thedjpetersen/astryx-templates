// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Theater Rehearsal Grid',
  description:
    "Rehearsal week for the play 'Salt and Cedar': three rooms, twelve scenes and a cast of eight on one grid. Every row is a three hour session, with rooms on the left and people on the right sharing one time scale, so a clash lines up with the scene that caused it. Hatched time is when a room is not booked or a person is away. Pick a scene, or drag it, and each open room shows where it would go and who could not make it. The clash list names each problem (away, or wanted in two rooms at once) and offers the move that leaves the fewest clashes in the week. Below the week, one day's calls list when each person is needed, and Send calls previews what everybody receives. Hours used per room and per person, clashes and calls all follow the same week, with undo. On phones it becomes one day at a time, room by room. Choose over film-call-sheet-builder when the unit is a week of rooms and people, not a shoot day with derived call times and labor rules.",
  category: 'Media - Theater Rehearsal Grid',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'Toast',
  ],
} satisfies AstryxPageTemplate;

export default template;
