// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Spool: Long-read Queue',
  description:
    'MOBILE read-it-later queue for Spool. Nine saved articles are wound on one drawn spool, a band of thread each, as wide as the minutes left in it, under the total (3 h 12 min left to read). The thread of the one you are holding runs off the spool to a needle: drag it to move your place and the excerpt, the band, the total, and the groups (Almost done, One sitting, Take your time) all follow. Fill 15, 25, or 40 minutes and a BottomSheet cuts lengths to fit, down to the paragraph you will stop at; finishing the session unwinds them. Archive has undo. One 430px column at every width. Choose over mobile-podcast-queue when progress is measured in paragraphs, over mobile-book-club-progress for a personal backlog, and over mobile-tonight-picker when tonight means filling minutes.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'DropdownMenu',
    'Heading',
    'Icon',
    'SegmentedControl',
    'SegmentedControlItem',
  ],
} satisfies AstryxPageTemplate;

export default template;
