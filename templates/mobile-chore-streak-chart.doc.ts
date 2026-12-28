// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Choreo — Saturday Chore Streak Chart',
  description:
    "Phone-first sticker chart for three kids' Saturday chores. Each kid has a drawn face inside a ring with one arc per chore; finishing a chore slaps its sticker onto the list, and chores a grown-up must check are pressed and held until a ring closes. The Chart tab is the fridge-door week of stars, sick days and misses, with streaks and a family marble jar that fills by one marble per chore. The Trades tab swaps two unfinished chores between kids from tear-off tickets or a new request sheet. All three tabs read one list, with undo. Choose for household routines, habits or streaks shared by several people; not for work task tracking.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
