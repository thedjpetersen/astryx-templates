// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Blog & Content Sections',
  description:
    'Magazine front page about train travel ("The Long Way"). Three lead stories sit in the windows of a carriage, each showing a drawn view from its own train that slides past in layers. Below: an index of all eight stories, sorted by reading time, with section filters, search, bookmarks, and an empty state; a night panorama with a pull quote; and a letter sign-up printed as a train ticket. Stories open in a reading Drawer whose contents list is a rail line: headings are stops, and a train moves along it as you scroll. Choose it for a blog or editorial landing page with its own reader; choose infinite-scroll-feed for a single stream of posts.',
  category: 'Marketing - Blog & Content Sections',
  componentsUsed: [
    'Button',
    'Drawer',
    'Icon',
    'IconButton',
    'Layout',
    'SegmentedControl',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
