// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Larkspur Rx — Prescription Pickup',
  description:
    "Phone-first pharmacy pickup. Each prescription is a selectable row showing the actual pill, price, refills and when it's ready. The headline gives the latest ready time among what you picked, so leaving out a slow one can mean going now. Two medicines that interact raise a warning with an offer to talk to the pharmacist, a switch uses the cash price where it's lower, and a sheet shows one scannable code for the order. Choose for collecting a chosen set of prepared items; not for dose tracking or refill requests.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon', 'Switch'],
} satisfies AstryxPageTemplate;

export default template;
