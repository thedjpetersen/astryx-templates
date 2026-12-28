// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Dovetail: Medication Schedule',
  description:
    'MOBILE medication schedule for Dovetail at 12:40 PM. A drawn pill box has four wells (morning, noon, evening, night) with each pill in its real shape and color. Two that clash in one well are tied together, the well turns amber, and the headline says so (Don’t take ibuprofen with lisinopril). Drag a pill to another well, or tap it for a BottomSheet that marks which times clash; the tie, the headline, the Keep apart list, and the dock follow. The dock offers the fix first, then only the pills that are due now. Every change can be undone. One 430px column at every width. Choose over mobile-prescription-pickup for the daily schedule, and over mobile-plant-care-roster when items affect each other.',
  category: 'Mobile',
  componentsUsed: [
    'BottomSheet',
    'Button',
    'CheckboxInput',
    'Heading',
    'Icon',
  ],
} satisfies AstryxPageTemplate;

export default template;
