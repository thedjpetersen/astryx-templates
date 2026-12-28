// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pitchloft — Brand-Deal Pitch Inbox',
  description:
    "Phone-first inbox of brand offers for one creator, sorted by how each compares with the creator's own rates: good as they are, worth asking for more, or below what the brand ever pays. Opening a pitch shows the brand's letter, the work at the creator's prices, and a price line that puts the offer, the rate, what the brand has paid before and a draggable ask on one scale. A month bar stays on screen and previews what each deal would add. Countering, accepting or passing moves the pitch, the total and the Booked tab together, with undo, and changing a rate sorts the inbox again. Choose for priced negotiation; not for general messages or invoices.",
  category: 'Mobile',
  componentsUsed: ['Heading', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
