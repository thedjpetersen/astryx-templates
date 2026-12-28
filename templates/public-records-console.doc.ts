// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Public Records Console',
  description:
    'Public records console for a city clerk, set on July 7, 2026. Each of six requests carries a ring with its working days left, sorted with the late ones first. The open request shows the legal 20 day clock as one cell per day, with stripes for days it stood still, and buttons to stop the clock or take ten more days. The documents are real text on drawn pages: yellow phrases are suggestions, a click blacks one out, and a switch shows exactly what the public would get, with the legal code beside each black bar. The packet panel follows every click with pages to send, documents held back, reasons, the bill, and a send button that stays off until every mark is decided. On phones the queue becomes a row of rings. Choose over privacy-dsar-intake when documents must be redacted and released, and over court-docketing-console when the clock can pause.',
  category: 'Public Sector / Transparency',
  componentsUsed: ['Button', 'EmptyState', 'Heading', 'Layout', 'LayoutContent', 'LayoutHeader', 'LayoutPanel', 'SegmentedControl', 'SegmentedControlItem', 'Switch'],
} satisfies AstryxPageTemplate;

export default template;
