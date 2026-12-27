// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Team Hub Home',
  description:
    "Team hub home for the Kestrel Labs Atlas team: the front door a member opens every morning. A drawn ridge cover plots the launch plan on a real date scale (walked path to today, milestones ahead, days to launch); below it, four pulse metrics act as tabs over one shared trend chart with a hover readout; pinned projects are expandable rows with a lead, progress, due date, latest note, and pin or unpin; an updates feed has a composer with a kind (note, decision, shipped), filters, inline drawn exhibits, and reaction toggles. A 340px side panel holds today's meetings with Join, channels that expand and mark themselves read, and people with shape-coded presence and local time. Starting a huddle or joining a meeting docks a call bar. Below 1180px today moves to the top and channels and people go last. Choose over office-home-launcher when the front door is one team's hub, not a suite-wide app launcher with search and storage; over messaging-shell when channels are a digest, not a live message stream; over notes-workspace-home when the surface links out rather than hosting an editable page; over timeline when activity is one section of a hub, not the whole page; over okr-tree when progress is a few pulse numbers, not an objectives tree with scoring.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'AvatarGroup',
    'Button',
    'DropdownMenu',
    'EmptyState',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
    'SegmentedControl',
    'SegmentedControlItem',
    'TextArea',
  ],
} satisfies AstryxPageTemplate;

export default template;
