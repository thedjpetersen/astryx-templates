// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Pharmacy Verification Queue',
  description:
    'Pharmacist’s final check before a prescription goes out. Four checks sit in quarters: the label against what the doctor wrote, a counting tray of pills beside the right one, a dose meter against the usual range, and arcs from the new medicine to anything it shouldn’t be mixed with. Verify opens only when each check is clear, fixed, or has a note of what was done, and then moves to the next patient. V verifies and H holds from the keyboard. Choose it for item-by-item release checks rather than tracking a trial over time.',
  category: 'Clinical - Pharmacy Operations',
  componentsUsed: [
    'Button',
    'Heading',
    'Kbd',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'Selector',
  ],
} satisfies AstryxPageTemplate;

export default template;
