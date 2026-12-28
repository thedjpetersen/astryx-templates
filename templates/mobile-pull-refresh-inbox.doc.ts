// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Parcelo — Pull to Refresh Inbox',
  description:
    "Phone-first delivery inbox where pulling the list down opens a cardboard box, and letting go past the open point checks the carriers. The first check moves a truck closer to the door, delivers one parcel and adds another; later checks say nothing is new. A header button does the same without the pull. Parcels are grouped by out for delivery, needs you, on the way and already here, and a sheet shows each one's history and fixes a stuck address. Choose for pull to refresh with visible news; not for message triage.",
  category: 'Mobile',
  componentsUsed: ['BottomSheet', 'Heading', 'Icon'],
} satisfies AstryxPageTemplate;

export default template;
