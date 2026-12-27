// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'KDS Expo Line',
  description:
    'Kitchen display for the person running the pass: fire tickets in age order whose heads turn amber then red, courses that burn down a timer or wait to be fired, dishes that tap to plated, station pills with live counts, allergy tags, rush, bump, and recall. A side panel keeps all-day counts, sold-out dishes, and bumped tickets. Choose it for a timed work queue read from across a room. Built with Layout, Drawer, Button, IconButton, and EmptyState around custom ticket, course-timer, and all-day rows.',
  category: 'Tools - Kitchen Display',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
