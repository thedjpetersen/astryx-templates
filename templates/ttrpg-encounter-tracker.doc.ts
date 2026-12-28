// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'TTRPG Encounter Tracker',
  description:
    'Tabletop role playing fight tracker for a game master, mid fight in round 3. A turn order rail that starts with whoever is acting sits above a drawn battle map with torches, coffins and water. Squares in walking range are lit; click one to move, click a creature to aim, then pick an action to roll. Real dice shapes show the roll against armor, damage comes off the health rim of the token, and the rail, creature panel and log update together. End turn counts down effects, applies burning, skips the fallen and starts the next round. Health buttons, four working effects, single dice and undo cover everything else. Dice follow a fixed sequence. Phones keep 31px squares and scroll the map to the acting creature. Choose over grid-feeder-console when turns, not time, move things forward.',
  category: 'Gaming - Tabletop Companion',
  componentsUsed: ['Button', 'Heading', 'Icon', 'IconButton', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel'],
} satisfies AstryxPageTemplate;

export default template;
