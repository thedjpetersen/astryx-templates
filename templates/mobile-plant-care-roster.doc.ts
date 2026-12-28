// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Fernly: Plant Care Roster',
  description:
    'MOBILE roster of twelve house plants drawn on four wooden shelves, one per room, on June 18. Each plant shows how it feels: leaves bend and lose color as the days since its last watering catch up with how often it needs it. A drop above a thirsty plant waters it, and one button waters them all; drops fall, the leaves spring up and the line under the pot starts counting again, with undo. The week across the top looks ahead, showing the shelves as they would be by that day. A sheet per plant gives a tip, its light and how often to water. One 430px column at every width. Choose over mobile-meal-quickadd-log when care comes round again rather than adding up, and over mobile-thermostat-schedule when the subject is living things rather than a device.',
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Button', 'Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
