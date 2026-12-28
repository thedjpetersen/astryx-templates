// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Murmur — Voice Memo Triage',
  description:
    "MOBILE way through a pile of voice memos, Murmur. One memo at a time: its waveform on top, its words underneath set large, and a tray of highlighters under the thumb. Pick yellow for to do, pink for buy or blue for an idea and tap a sentence; it's marked in the words and in the sound, and a shorter version goes on the matching list. An eraser takes marks off. Playing dims what hasn't been said yet, and the waveform can be dragged. A BottomSheet shows what's been kept so far, and after the last memo the three lists take over the screen with tick boxes. The pens keep their colours and dark ink in both modes. One 430px column at every width. Choose over transcript templates when rambling has to become a few short lists.",
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
    'IconButton',
  ],
} satisfies AstryxPageTemplate;

export default template;
