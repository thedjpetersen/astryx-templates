// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Earmark — Up Next Queue',
  description:
    'Phone-first podcast queue laid out as a timetable. The title says when listening ends; every episode shows its start time, and a movable Home line cuts the list where the commute stops. Dragging a row, changing speed, archiving with undo or adding from a sheet recalculates every time. A dark player with a waveform scrubber stays docked, with chapters and a sleep timer in a sheet. Choose for user-ordered media that has to fit a time window; not for single-episode playback or library browsing.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
