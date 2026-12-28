// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Marquee — Collapsing Profile Header',
  description:
    "Phone-first artist profile whose header folds up with the scroll. The cover is five sheets of cut paper that leave at different speeds, the portrait shrinks into the title bar, the name and a small Follow button appear there once the originals are gone, and the Work, Shows and About tabs stop under the bar. Ten cut-paper pieces fill two edge-to-edge columns and open in a bottom sheet with likes; following updates the count and draws its check. Reduced motion keeps the folding but drops the layered drift. Choose for a public creator or portfolio profile with a scroll-driven header; not for account settings or analytics.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
