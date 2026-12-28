// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Relay Rooms — Poll Reveal',
  description:
    "Phone-first group chat with polls in the thread. An open poll shows only how many people have answered until you vote; then bars grow, numbers count up, voters' faces arrive and a crown marks the leader. You can move your vote with undo, switch between votes and percent, see who chose what in a sheet, and send messages. Choose when a group picks between options inside a conversation; not for yes or no invitations or long surveys.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
