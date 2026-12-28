// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Tetherline: Luggage Scan Trail',
  description:
    'MOBILE luggage tracker for Tetherline at 13:05 in Lisbon. Three drawn bags on top; the picked one gets a plain answer (Your duffel is in Lisbon, and you left without it), a map of western Europe with you and the bag on it, and a chart of the day, Amsterdam above Lisbon, where your line and the bag’s come apart and meet again. Drag across the chart, or tap a scan time, and both move on the map. A BottomSheet offers hotel, courier, or desk; the choice rewrites the headline and can be undone. Bags that stayed with you say so and need nothing. One 430px column at every width. Choose over mobile-transit-companion when the trip is reconstructed from scans, and over mobile-run-route-recap when two paths are compared.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'Heading',
    'Icon',
  ],
} satisfies AstryxPageTemplate;

export default template;
