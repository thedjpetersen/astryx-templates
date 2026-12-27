// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Decision Log & RFC Review',
  description:
    "Engineering decision log and RFC review in three panes. A 328px list of decision records has shape-coded status (open, accepted, declined, replaced), search, and filters; the centre renders the selected proposal as a document with a problem statement and chart, an options section that switches between a scored comparison matrix and for-and-against lists, and the proposal text, with comment threads anchored to paragraphs in the margin; a 312px sign-off pane shows wax-seal approvals, reviewer stances with notes, your own Approve or Concern, and the chain of replaced decisions. A proposal unlocks Accept at three approvals with no unanswered concern, and resolving a thread answers the concern that came from it. New proposals are created from a dialog. Below 1200px sign-off moves under the document; below 820px the list is the first screen. Choose over doc-comments-review when the surface is a register of decisions with status and lineage, not one document under review; over notes-workspace-home when records are structured, not free pages; over meet-recap when the artifact is the decision, not the meeting; over timeline when entries are status-driven records, not a dated event feed.",
  category: 'Team Workspace',
  componentsUsed: [
    'Avatar',
    'Button',
    'Dialog',
    'DialogHeader',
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
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
